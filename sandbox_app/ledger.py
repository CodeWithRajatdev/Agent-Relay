"""Order & Webhook Ledger processor (intentionally buggy starter for PS-05)."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from sandbox_app.partner_gateway import PartnerGateway


class OrderLedger:
    """Processes customer orders and partner webhook retries against a ledger."""

    def __init__(
        self,
        gateway: PartnerGateway,
        initial_balances: Optional[Dict[str, int]] = None,
    ) -> None:
        self.gateway = gateway
        self.balances: Dict[str, int] = dict(initial_balances or {})
        self.merchant_balance: int = 0
        self.entries: List[Dict[str, Any]] = []

    def process_order(
        self,
        order_id: str,
        customer_id: str,
        amount_rupees: float,
    ) -> Dict[str, Any]:
        """Debit customer, charge partner gateway, and credit merchant ledger."""
        amount_paise = int(round(amount_rupees * 100))
        if self.balances.get(customer_id, 0) < amount_paise:
            raise ValueError(f"Insufficient balance for customer {customer_id}")

        # Non-atomic mutation: debits before confirming gateway settlement.
        self.balances[customer_id] -= amount_paise

        resp = self.gateway.charge(
            order_id=order_id,
            customer_id=customer_id,
            amount=float(amount_rupees),
            headers={"X-Idempotency-Key": order_id},
        )
        if resp.status_code != 200:
            raise RuntimeError(
                f"Gateway charge failed: HTTP {resp.status_code} "
                f"{resp.error_code} - {resp.message}"
            )

        self.merchant_balance += amount_paise
        entry = {
            "order_id": order_id,
            "customer_id": customer_id,
            "amount_paise": amount_paise,
            "charge_id": resp.charge_id,
        }
        self.entries.append(entry)
        return entry

    def handle_webhook_retry(
        self,
        order_id: str,
        customer_id: str,
        amount_paise: int,
    ) -> Dict[str, Any]:
        """Handle an inbound payment webhook (which may be retried by partner)."""
        if self.balances.get(customer_id, 0) < amount_paise:
            raise ValueError(f"Insufficient balance for customer {customer_id}")

        resp = self.gateway.charge(
            order_id=order_id,
            customer_id=customer_id,
            amount=amount_paise,
            headers={"X-Idempotency-Key": order_id},
        )
        if resp.status_code != 200:
            raise RuntimeError(
                f"Webhook charge failed: HTTP {resp.status_code} "
                f"{resp.error_code} - {resp.message}"
            )

        if not resp.idempotent_replay:
            self.balances[customer_id] -= amount_paise
            self.merchant_balance += amount_paise
            entry = {
                "order_id": order_id,
                "customer_id": customer_id,
                "amount_paise": amount_paise,
                "charge_id": resp.charge_id,
            }
            self.entries.append(entry)
            return entry

        return {
            "order_id": order_id,
            "customer_id": customer_id,
            "amount_paise": amount_paise,
            "charge_id": resp.charge_id,
            "replayed": True,
        }
