"""Factory for instantiating persona prompts based on session context."""

from __future__ import annotations

from typing import Dict, Type

from ..models import InternalSessionContext
from .base import BasePersonaPrompt
from .personas.samarth import SamarthRaoPrompt

SUPPORTED_PERSONAS: Dict[str, Type[BasePersonaPrompt]] = {
    "samarth": SamarthRaoPrompt,
    "arjun": SamarthRaoPrompt,
    "tanya": SamarthRaoPrompt,
    "vivan": SamarthRaoPrompt,
    "riddhi": SamarthRaoPrompt,
    "shreya": SamarthRaoPrompt,
}


def resolve_persona_id(persona_name_or_id: str) -> str:
    """Normalizes persona string (e.g., 'Samarth Rao' or 'samarth') to internal key."""
    norm = (persona_name_or_id or "").strip().lower()
    if "samarth" in norm:
        return "samarth"
    if "arjun" in norm:
        return "arjun"
    if "tanya" in norm:
        return "tanya"
    if "riddhi" in norm:
        return "riddhi"
    if "vivan" in norm:
        return "vivan"
    if "shreya" in norm:
        return "shreya"
    raise ValueError(f"Persona '{persona_name_or_id}' is not yet implemented.")


def create_persona_prompt(session_context: InternalSessionContext) -> BasePersonaPrompt:
    """Builds the authorized persona prompt instance for the given session."""
    persona_key = resolve_persona_id(session_context.interviewerPersona)
    prompt_cls = SUPPORTED_PERSONAS.get(persona_key)
    if not prompt_cls:
        raise ValueError(f"Persona '{session_context.interviewerPersona}' is not yet implemented.")
    return prompt_cls(session_context)

