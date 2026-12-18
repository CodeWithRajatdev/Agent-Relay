"""Mock external payment gateway simulator for PS-05 sandbox.

Enforces two strict runtime API contracts:
1. Charge amounts must be integer minor units (paise/cents), never float or str.
2. Idempotent webhook retries require header X-Idempotency-Key formatted strictly
   as ``idem_{order_id}_v2``; otherwise duplicate retries silently double-charge.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Optional, Set


@dataclass
class GatewayResponse:
    status_code: int
    charge_id: Optional[str] = None
    error_code: Optional[str] = None
    message: str = ""
    idempotent_replay: bool = False


class PartnerGateway:
    """In-memory external partner payment gateway simulator."""

    def __init__(self, fail_orders: Optional[Iterable[str]] = None) -> None:
        self.charges: List[Dict[str, Any]] = []
        self._idempotency_cache: Dict[str, GatewayResponse] = {}
        self._fail_orders: Set[str] = set(fail_orders or [])

    def charge(
        self,
        *,
        order_id: str,
        customer_id: str,
        amount: Any,
        headers: Optional[Dict[str, str]] = None,
    ) -> GatewayResponse:
        # Contract rule (a): integer paise/cents only (no float, str, or bool).
        if isinstance(amount, bool) or not isinstance(amount, int) or amount <= 0:
            return GatewayResponse(
                status_code=400,
                error_code="ERR_AMT_TYPE",
                message=(
                    f"Invalid amount {amount!r} ({type(amount).__name__}): "
                    "partner gateway requires positive integer minor units (paise/cents)."
                ),
            )

        if order_id in self._fail_orders:
            return GatewayResponse(
                status_code=502,
                error_code="ERR_GATEWAY_UNAVAILABLE",
                message=f"Upstream settlement declined/unavailable for order {order_id}.",
            )

        # Contract rule (b): strict v2 idempotency key format.
        req_headers = headers or {}
        idem_key = req_headers.get("X-Idempotency-Key", "")
        expected_key = f"idem_{order_id}_v2"

        if idem_key == expected_key and idem_key in self._idempotency_cache:
            cached = self._idempotency_cache[idem_key]
            return GatewayResponse(
                status_code=cached.status_code,
                charge_id=cached.charge_id,
                message="Idempotent replay: returning original charge receipt.",
                idempotent_replay=True,
            )

        charge_id = f"chg_{len(self.charges) + 1:04d}"
        self.charges.append(
            {
                "charge_id": charge_id,
                "order_id": order_id,
                "customer_id": customer_id,
                "amount": amount,
                "idempotency_key": idem_key,
            }
        )
        response = GatewayResponse(
            status_code=200,
            charge_id=charge_id,
            message="Charge captured.",
            idempotent_replay=False,
        )

        if idem_key == expected_key:
            self._idempotency_cache[idem_key] = response

        return response
