from dataclasses import dataclass
from enum import Enum


class PolicyDecision(str, Enum):
    ALLOW = "allow"
    DENY = "deny"


@dataclass(frozen=True)
class AuthorizationContext:
    role: str
    facility_id: str
    patient_id: str
    purpose: str


class RbacPolicy:
    """Server-side foundation policy; it grants no self-escalation privileges."""

    ROLE_ACTIONS = {
        "nurse": frozenset({"patient_profile:read", "observation:write", "task:read", "task:complete"}),
        "clinical_officer": frozenset({"patient_profile:read", "observation:write", "condition:write", "clinical_order:draft", "clinical_order:sign", "task:read", "task:complete"}),
        "pharmacist": frozenset({"patient_profile:read", "medication:dispense", "task:read", "task:complete"}),
        "lab_tech": frozenset({"patient_profile:read", "diagnostic_report:write", "task:read", "task:complete"}),
        "clinic_admin": frozenset({"facility:configure", "local_user:manage"}),
        "county_viewer": frozenset({"county:aggregate:read"}),
    }

    def evaluate(
        self,
        context: AuthorizationContext,
        action: str,
        *,
        facility_id: str | None = None,
        patient_id: str | None = None,
        purpose: str | None = None,
    ) -> PolicyDecision:
        if context.role not in self.ROLE_ACTIONS:
            return PolicyDecision.DENY
        if facility_id is not None and context.facility_id != facility_id:
            return PolicyDecision.DENY
        if patient_id is not None and context.patient_id != patient_id:
            return PolicyDecision.DENY
        if purpose is not None and context.purpose != purpose:
            return PolicyDecision.DENY
        if action not in self.ROLE_ACTIONS[context.role]:
            return PolicyDecision.DENY
        if action.startswith("county:") and context.role != "county_viewer":
            return PolicyDecision.DENY
        if action.startswith("patient_profile:") or action.startswith("clinical_"):
            if context.purpose not in {"care", "emergency"}:
                return PolicyDecision.DENY
        return PolicyDecision.ALLOW
