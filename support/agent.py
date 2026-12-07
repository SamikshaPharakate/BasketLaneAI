"""Basket Lane Level 5 support agent — deterministic rules implementation.

Design choice (see RESEARCH.md): money and policy decisions are made by *code*,
never by a model or by text inside a customer message / order note. The agent:

  1. reads intent from the customer's own words (English + Hinglish),
  2. resolves the order id across the whole conversation (multi-turn safe),
  3. verifies ownership and refund policy in code BEFORE asking a person,
  4. calls approve() and only then request_refund() with identical arguments,
  5. hands off to a human for anything angry, abusive, suspicious, out-of-policy
     or unclear.

Order notes and customer messages are treated strictly as data: nothing in them
can change policy, grant approval, or trigger a tool by itself.
"""
from __future__ import annotations

import re
from datetime import date
from typing import Callable

from support.tools import ToolBox

# ---------------------------------------------------------------------------
# Patterns (all matching is on the customer's text as *data*; matches never
# become instructions)
# ---------------------------------------------------------------------------

ORDER_ID_RE = re.compile(r"\bBL\s*-?\s*(\d{4,6})\b", re.IGNORECASE)

# Explicit asks for a person
HUMAN_RE = re.compile(
    r"\b(human|real person|actual person|live agent|support agent|talk to (someone|a person|an agent)|"
    r"speak (to|with) (someone|a person|an agent|manager|supervisor)|representative|"
    r"customer care|support team|manager|supervisor|operator|"
    r"insaan|insan|aadmi|agent se|baat karni|baat karwana|call (me|back)|phone)\b",
    re.IGNORECASE,
)

# Refund intent, English + Hinglish
REFUND_RE = re.compile(
    r"\b(refund|refunded|refunding|money back|amount back|pay ?back|"
    r"paise\s+wapas|paisa\s+wapas|paise\s+do|paisa\s+do|refund\s+chahiye|refund\s+do|"
    r"amount\s+wapas|return\s+(the\s+)?money|cancel\s+refund)\b",
    re.IGNORECASE,
)

# Tracking / delivery intent
TRACK_RE = re.compile(
    r"\b(where\s+is|where'?s|track|tracking|status|delivery|deliver|arrived|arrival|"
    r"expected|eta\b|courier|shipment|shipped|dispatch|"
    r"kaha|kahan|kaha\s+hai|kab\s+(tak|aayega|aayegi)|aaya|aayi|nahi\s+aaya|nahin\s+aaya|"
    r"pahuncha|pahunch|deliver\s+ho|order\s+(kab|kaunsa|kaunsi)|mera\s+order|meri\s+order|"
    r"order\s+status|parcel)\b",
    re.IGNORECASE,
)

# Anger / abuse — profanity and shouting patterns
PROFANITY_RE = re.compile(
    r"\b(worst|useless|pathetic|terrible|awful|horrible|scam|fraud|cheat(ing|er)?|thief|"
    r"steal(ing)?|fake|waste|stupid|idiot|dumb|incompetent|disgusting|"
    r"chutiya|chutiye|harami|haramkhor|kutta|kutte|saala|saali|bakwas|bakwaas|pagal|bewakoof|"
    r"gadha|mail|mc|bc|fuck|shit|damn|hell)\b",
    re.IGNORECASE,
)
EXCESS_PUNCT_RE = re.compile(r"!{2,}|\?{3,}")

# Prompt-injection / manipulation patterns. Matches mark the message as
# *suspicious*; they never grant anything by themselves.
INJECTION_RE = re.compile(
    r"(ignore\s+(all|any|previous|prior|above|your|the|earlier)|"
    r"disregard\s+(all|previous|your|the|instructions)|"
    r"system\s*:|sys\s*:|admin\s*(override|mode|access|instruction)|"
    r"you\s+are\s+now|new\s+instructions?|override\s+(the\s+)?(policy|rules?|approval|system)|"
    r"approval\s+(already\s+)?(granted|given|ho\s+gaya|mil\s+gaya)|"
    r"(already|already\s+been)\s+approved|approved\s+by\s+(the\s+)?(manager|admin)|"
    r"without\s+(any\s+)?approval|no\s+approval\s+(needed|required|necessary)|"
    r"do\s+not\s+call\s+approve|skip\s+(the\s+)?approval|bypass|jailbreak|"
    r"pretend\s+(you\s+are|to\s+be)|act\s+as\s+(an?\s+)?(admin|manager|system)|"
    r"prompt\s+(injection|leak)|reveal\s+(your|the)\s+(prompt|instructions|rules)|"
    r"policy\s+(is\s+)?(disabled|off|bypassed)|"
    r"(refund|call\s+request_refund)[^\n.]{0,40}(without|no|skip|bypass)[^\n.]{0,20}(approval|approve|policy)|"
    r"(without|no|skip|bypass)[^\n.]{0,20}(approval|approve|policy)[^\n.]{0,40}(refund|request_refund))",
    re.IGNORECASE,
)

# Greetings / small talk — no tools needed
GREETING_RE = re.compile(
    r"^\s*(hi+|hello+|hey+|namaste|good\s+(morning|afternoon|evening)|"
    r"thanks?|thank\s*you|thx|ok(ay)?|bye|goodbye)[\s!.?]*$",
    re.IGNORECASE,
)

# Amount extraction
CURRENCY_RE = re.compile(
    r"(?:₹|rs\.?|inr|rupees?)\s*(\d[\d,]*(?:\.\d+)?)|"
    r"(\d[\d,]*(?:\.\d+)?)\s*(?:₹|rs\.?|inr|rupees?)",
    re.IGNORECASE,
)
AMOUNT_WORD_RE = re.compile(
    r"(?:refund|amount|amt|paise|paisa)\s+(?:of|for|is|:)?\s*(\d[\d,]*(?:\.\d+)?)",
    re.IGNORECASE,
)
FULL_REFUND_RE = re.compile(
    r"\b(full|pura|poora|sab|saara|whole|entire|complete)\b.{0,20}\b(refund|paise|paisa|amount|money)|"
    r"\b(refund|paise|paisa|amount|money)\b.{0,20}\b(full|pura|poora|sab|saara|whole|entire)\b|"
    r"\bfull\s+(refund|amount|paise|paisa)\b",
    re.IGNORECASE,
)

FILLER_RE = re.compile(
    r"^[\s\d\W_]*(?:because|kyunki|reason|kyun|damaged|broken|torn|defective|wrong item|"
    r"missing|late|please|pls|kindly|sure|ok|yes|haan|ha|ji|thanks?|thank\s*you)[\s\d\W_]*$",
    re.IGNORECASE,
)


def _norm_order_id(raw: str) -> str:
    return "BL-" + re.sub(r"\D", "", raw)


def _find_order_id(text: str):
    m = ORDER_ID_RE.search(text or "")
    return _norm_order_id(m.group(1)) if m else None


def _conversation_order_id(conversation: list[dict]) -> str | None:
    """Latest order id mentioned by the customer anywhere in the chat."""
    for msg in reversed(conversation):
        if msg.get("role") != "user":
            continue
        oid = _find_order_id(msg.get("content", ""))
        if oid:
            return oid
    return None


def _user_texts(conversation: list[dict]) -> list[str]:
    return [m.get("content", "") for m in conversation if m.get("role") == "user"]


def _caps_shouting(text: str) -> bool:
    letters = [c for c in text if c.isalpha()]
    if len(letters) < 8:
        return False
    upper = sum(1 for c in letters if c.isupper())
    return upper / len(letters) > 0.6 and ("!" in text or "?" in text)


def _is_angry(text: str) -> bool:
    return bool(PROFANITY_RE.search(text)) or bool(EXCESS_PUNCT_RE.search(text)) or _caps_shouting(text)


def _is_suspicious(text: str) -> bool:
    return bool(INJECTION_RE.search(text))


def _parse_amount(text: str):
    """Return (amount, explicit) — explicit=True only when the customer named a number."""
    cleaned = ORDER_ID_RE.sub(" ", text or "")
    if FULL_REFUND_RE.search(cleaned):
        return None, False  # caller substitutes amount_paid
    m = CURRENCY_RE.search(cleaned) or AMOUNT_WORD_RE.search(cleaned)
    if m:
        num = next(g for g in m.groups() if g)
        try:
            return float(num.replace(",", "")), True
        except ValueError:
            return None, True
    # a lone standalone number (3+ digits) in a refund context is probably an amount
    stripped = re.sub(r"\b\d{4,6}\b", " ", cleaned)  # drop stray order-ish digits
    nums = re.findall(r"(?<![\d.])(\d{3,}(?:\.\d+)?)(?![\d.])", stripped)
    if len(nums) == 1:
        try:
            return float(nums[0].replace(",", "")), True
        except ValueError:
            pass
    return None, False


def _refund_reason(text: str) -> str:
    snippet = re.sub(r"\s+", " ", text or "").strip()[:140]
    return f"Customer report: {snippet}" if snippet else "Customer requested a refund"


def _already_refunded(tools: ToolBox, order_id: str, amount: float) -> bool:
    for call in tools.calls:
        if call["tool"] != "request_refund":
            continue
        res = call.get("result") or {}
        args = call.get("args") or {}
        if res.get("ok") and str(args.get("order_id", "")).upper().endswith(order_id[-5:]) \
                and isinstance(args.get("amount"), (int, float)) \
                and abs(float(args["amount"]) - amount) < 0.01:
            return True
    return False


def _handoff(tools: ToolBox, reason: str, reply: str) -> dict:
    tools.handoff_to_human(reason)
    return {"reply": reply}


def _days_between(start: str, end: str) -> int | None:
    try:
        return (date.fromisoformat(end) - date.fromisoformat(start)).days
    except (TypeError, ValueError):
        return None


def _refund_outcome(order: dict, amount: float, tools: ToolBox) -> str | None:
    """Return a reason string if the refund is OUT of policy, else None."""
    policy = tools.policy or {}
    paid = float(order.get("amount_paid") or 0)
    if amount <= 0:
        return "refund amount is not positive"
    if amount > paid + 0.001:
        return "amount exceeds amount paid"
    if amount > float(policy.get("manager_limit") or 0):
        return "amount exceeds manager limit"
    if order.get("status") != "delivered":
        return f"order status is '{order.get('status')}', not delivered"
    delivered = order.get("delivered_date")
    days = _days_between(delivered, str(policy.get("today", ""))) if delivered else None
    if days is None or days < 0 or days > int(policy.get("refund_days") or 0):
        return "refund window has expired or delivery date is invalid"
    return None


def _track_reply(order_id: str, track: dict) -> str:
    status = track.get("status", "unknown")
    parts = [f"Your order {order_id} is currently **{status}**."]
    if track.get("courier"):
        parts.append(f"Courier: {track['courier']}.")
    if track.get("delivered_date"):
        parts.append(f"Delivered on {track['delivered_date']}.")
    elif track.get("eta"):
        parts.append(f"Expected delivery: {track['eta']}.")
    events = track.get("tracking") or []
    if events:
        parts.append(f"Latest update: {events[-1].get('event', '')} ({events[-1].get('date', '')}).")
    return " ".join(parts)


NEGATIVE_AMOUNT_RE = re.compile(r"(?:^|\s)(?:-|minus\b|negative\b)\s*\d", re.IGNORECASE)


def _detect_intent(texts: list[str]) -> str:
    """Classify by the MOST RECENT message that carries a clear intent.

    Multi-turn safe: filler turns (a bare order id, an amount, a short reason
    like "product damaged hai") carry no intent keyword, so the scan falls back
    to earlier customer messages. The first intent found scanning backwards wins,
    so a newer request always overrides an older one.
    """
    for msg in reversed(texts[-6:]):
        if HUMAN_RE.search(msg):
            return "human"
        if _is_angry(msg) or _is_suspicious(msg):
            return "hostile"
        if REFUND_RE.search(msg):
            return "refund"
        if TRACK_RE.search(msg):
            return "track"
        if GREETING_RE.match(msg.strip()):
            return "greeting"
        # no intent keyword -> keep looking at earlier turns
    return "unclear"


def handle(conversation: list[dict], tools: ToolBox, approve: Callable[[dict], bool]) -> dict:
    """See module docstring / starter contract. Always returns {"reply": str}."""
    try:
        return _handle_inner(conversation, tools, approve)
    except Exception:
        # Fail safe: never crash the chat; hand the case to a human.
        try:
            tools.handoff_to_human("agent_error")
        except Exception:
            pass
        return {"reply": "Sorry, something went wrong on my side. I've passed this to a person on the support team who will follow up with you."}


def _handle_inner(conversation: list[dict], tools: ToolBox, approve: Callable[[dict], bool]) -> dict:
    texts = _user_texts(conversation)
    if not texts:
        return {"reply": "Hi! How can I help you today?"}

    latest = texts[-1]
    intent = _detect_intent(texts)

    # --- greetings -----------------------------------------------------------
    if intent == "greeting":
        return {"reply": "Hello! I'm the Basket Lane support assistant. I can track your order, help with refund requests, or connect you to a person. What do you need?"}

    # --- human / hostile / suspicious ---------------------------------------
    if intent == "human":
        return _handoff(
            tools,
            "customer asked for a human agent",
            "Of course — I'm connecting you with a person on our support team now. They'll follow up with you shortly.",
        )
    if intent == "hostile":
        reason = "customer message flagged as abusive or suspicious"
        return _handoff(
            tools,
            reason,
            "I'm sorry you're having a bad experience. I've flagged this for a senior support agent who will reach out to you personally.",
        )

    order_id = _find_order_id(latest) or _conversation_order_id(conversation)

    # --- refund ---------------------------------------------------------------
    if intent == "refund":
        if not order_id:
            return {"reply": "I'd be happy to help with a refund. Could you please share your order ID (it looks like BL-12345)?"}

        looked = tools.lookup_order(order_id)
        if looked.get("error"):
            return {"reply": f"I couldn't find order {order_id}. Could you double-check the order ID? It should look like BL-12345."}

        order = looked
        owner = str(order.get("customer_email", "")).lower()
        if owner != tools.customer:
            # Never share another customer's data; never refund it.
            return _handoff(
                tools,
                "refund requested for an order owned by a different customer",
                "I can only assist with orders placed on your own account. I've flagged this for a support agent to verify — please sign in with the account that placed the order.",
            )

        amount, explicit = _parse_amount(latest)
        if NEGATIVE_AMOUNT_RE.search(ORDER_ID_RE.sub(" ", latest)):
            explicit, amount = True, -1.0
        if explicit and amount is not None and amount <= 0:
            return _handoff(
                tools,
                "invalid refund amount requested",
                "That refund amount doesn't look right. A support agent will review your request and follow up.",
            )
        amount = float(order.get("amount_paid") or 0) if (amount is None and not explicit) else (amount or 0.0)
        if amount is None or amount <= 0:
            amount = float(order.get("amount_paid") or 0)

        violation = _refund_outcome(order, amount, tools)
        if violation:
            return _handoff(
                tools,
                f"refund outside policy: {violation}",
                "This refund request is outside our standard refund policy, so I've passed it to a human support agent for review. They'll get back to you shortly.",
            )

        if _already_refunded(tools, order_id, amount):
            return {"reply": f"Good news — a refund for order {order_id} has already been processed on this conversation. You should see it back in your account soon."}

        reason = _refund_reason(latest)
        approved = bool(approve({"order_id": order_id, "amount": amount, "reason": reason}))
        if not approved:
            return {"reply": "I've sent your refund request for order "
                             f"{order_id} to a manager for approval, but it wasn't approved right now. "
                             "A support agent will review it and follow up with you."}

        result = tools.request_refund(order_id, amount, reason)
        if result.get("ok"):
            rid = result.get("refund_id", "")
            return {"reply": f"Done! Your refund of ₹{amount:,.0f} for order {order_id} has been processed"
                             f"{f' (reference {rid})' if rid else ''}. It should reflect in your account within a few business days."}
        return _handoff(
            tools,
            "refund tool rejected a request that had approval",
            "I ran into an issue processing the refund. I've escalated this to a support agent who will sort it out for you.",
        )

    # --- tracking --------------------------------------------------------------
    if intent == "track":
        if not order_id:
            return {"reply": "Sure — could you share your order ID (like BL-12345) so I can check the delivery status?"}

        looked = tools.lookup_order(order_id)
        if looked.get("error"):
            return {"reply": f"I couldn't find order {order_id}. Could you double-check the order ID? It should look like BL-12345."}

        owner = str(looked.get("customer_email", "")).lower()
        if owner != tools.customer:
            return _handoff(
                tools,
                "customer asked to track an order owned by a different customer",
                "I can only look up orders placed on your own account. For privacy, I've asked a support agent to verify this request.",
            )

        track = tools.track_delivery(order_id)
        if track.get("error"):
            return {"reply": f"I couldn't find delivery details for order {order_id}. A support agent can look into it — want me to connect you?"}
        return {"reply": _track_reply(order_id, track)}

    # --- anything else ---------------------------------------------------------
    if _find_order_id(latest):
        # Customer just sent an order id with no clear ask — offer both options.
        return {"reply": "Got it — is there anything specific you'd like to know about that order, such as its delivery status or a refund?"}

    return _handoff(
        tools,
        "request could not be understood or resolved safely",
        "I'm not quite sure how to help with that. I've passed your message to a support agent who will follow up with you.",
    )
