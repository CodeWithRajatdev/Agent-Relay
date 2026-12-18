"""Integration tests for the Order & Webhook Ledger mini-service."""

import pytest

from sandbox_app.ledger import OrderLedger
from sandbox_app.partner_gateway import PartnerGateway


def test_process_order_uses_integer_paise_contract():
    gateway = PartnerGateway()
    ledger = OrderLedger(gateway, initial_balances={"cust_1": 100_000})

    entry = ledger.process_order(
        order_id="ORD-1001",
        customer_id="cust_1",
        amount_rupees=199.50,
    )

    assert entry["amount_paise"] == 19_950
    assert len(gateway.charges) == 1
    assert gateway.charges[0]["amount"] == 19_950
    assert ledger.balances["cust_1"] == 80_050
    assert ledger.merchant_balance == 19_950


def test_webhook_retry_is_idempotent_no_double_charge():
    gateway = PartnerGateway()
    ledger = OrderLedger(gateway, initial_balances={"cust_2": 200_000})

    first = ledger.handle_webhook_retry("ORD-2002", "cust_2", 50_000)
    second = ledger.handle_webhook_retry("ORD-2002", "cust_2", 50_000)

    assert len(gateway.charges) == 1, (
        f"Expected 1 gateway charge after webhook retry, got {len(gateway.charges)} "
        "(silent double-charge!)"
    )
    assert first["charge_id"] == second["charge_id"]
    assert ledger.balances["cust_2"] == 150_000
    assert ledger.merchant_balance == 50_000
    assert len(ledger.entries) == 1


def test_failed_charge_rolls_back_balance_atomically():
    gateway = PartnerGateway(fail_orders={"ORD-3003"})
    ledger = OrderLedger(gateway, initial_balances={"cust_3": 100_000})

    with pytest.raises(RuntimeError):
        ledger.process_order(
            order_id="ORD-3003",
            customer_id="cust_3",
            amount_rupees=250.00,
        )

    assert ledger.balances["cust_3"] == 100_000, (
        f"Customer balance corrupted after failed charge: "
        f"expected 100000, got {ledger.balances['cust_3']}"
    )
    assert ledger.merchant_balance == 0
    assert ledger.entries == []
