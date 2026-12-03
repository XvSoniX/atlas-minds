from typing import Protocol


class PaymentGateway(Protocol):
    def resolve(self, success: bool) -> bool: ...


class DevelopmentPaymentGateway:
    def resolve(self, success: bool) -> bool:
        return success
