from typing import Literal, TypedDict
import os
from langchain_groq import ChatGroq
from dotenv import load_dotenv
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field
load_dotenv()  # Load environment variables from .env file
MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
MAX_REVISIONS=int(os.getenv("MAX_REVISIONS", 2))
model=ChatGroq(
    api_key=os.getenv("GROQ_API_KEY"),
    model=MODEL,
)
# // making a blog writing self correcting agent 
class State(TypedDict):
    topic: str
    draft: str
    feedback: str
    decision: Literal["PASS","FAIL"]
    revisions: int


class WorkflowEvent(TypedDict):
    agent: str
    draft: str
    decision: str
    feedback: str
    revision_count: int


class WorkflowResult(TypedDict):
    topic: str
    events: list[WorkflowEvent]
    final_answer: str
    final_decision: Literal["PASS", "FAIL"]
    revision_count: int
    provider: str
    model: str


class ReviewResult(BaseModel):
    decision: Literal["PASS", "FAIL"] = Field(
        description="Accept a sufficiently strong draft, otherwise request a revision."
    )
    feedback: str = Field(
        description="Specific, actionable feedback; empty when the draft is accepted."
    )


def reviewer(state: State) -> dict[str, str]:
    prompt = f"""Review this blog draft for relevance to the topic, factual care,
clarity, organization, and grammar. Do not rewrite the draft.

Accept it only if it meets these criteria. Otherwise request a revision and
give concise, specific instructions the writer can act on. Do not ask for
unsupported claims or invented citations.

Topic: {state['topic']}
Draft:
{state['draft']}"""

    review = model.with_structured_output(ReviewResult).invoke(prompt)
    if not isinstance(review, ReviewResult):
        raise TypeError("The reviewer model returned an invalid review.")

    return {"decision": review.decision, "feedback": review.feedback}


def writer(state: State) -> dict[str, str | int]:
    prompt = f"""Write a clear, engaging initial blog draft about the topic below.
Return only the draft.

Topic: {state['topic']}"""

    response = model.invoke(prompt)
    if not isinstance(response.content, str):
        raise TypeError("The writer model returned non-text content.")

    return {"draft": response.content, "revisions": 0}


def reviser(state: State) -> dict[str, str | int]:
    if not state["draft"]:
        raise ValueError("Cannot revise because the draft is empty.")
    if not state["feedback"]:
        raise ValueError("Cannot revise without reviewer feedback.")

    prompt = f"""Revise the blog draft using the reviewer feedback.
Preserve strong material, address each specific point, and return only the
revised draft.

Topic: {state['topic']}
Reviewer feedback: {state['feedback']}
Current draft:
{state['draft']}"""

    response = model.invoke(prompt)
    if not isinstance(response.content, str):
        raise TypeError("The reviser model returned non-text content.")

    return {
        "draft": response.content,
        "revisions": state["revisions"] + 1,
    }
def route_after_review(state: State) -> Literal["done", "revise"]:
    if state["decision"] == "PASS":
        return "done"
    if state["revisions"] >= MAX_REVISIONS:
        return "done"
    return "revise"


builder = StateGraph(State)
builder.add_node("writer", writer)
builder.add_node("reviewer", reviewer)
builder.add_node("reviser", reviser)
builder.add_edge(START, "writer")
builder.add_edge("writer", "reviewer")
builder.add_conditional_edges(
    "reviewer",
    route_after_review,
    {"done": END, "revise": "reviser"},
)
builder.add_edge("reviser", "reviewer")
graph = builder.compile()
def run_workflow(topic: str) -> WorkflowResult:
    initial_state: State = {
        "topic": topic,
        "draft": "",
        "feedback": "",
        "decision": "FAIL",
        "revisions": 0,
    }
    final_state = initial_state.copy()
    events: list[WorkflowEvent] = []
    for update in graph.stream(initial_state, stream_mode="updates"):
        for node_name, values in update.items():
            final_state.update(values)
            events.append(
                {
                    "agent": node_name,
                    "draft": values.get("draft", ""),
                    "decision": values.get("decision", ""),
                    "feedback": values.get("feedback", ""),
                    "revision_count": final_state["revisions"],
                }
            )

    return {
        "topic": topic,
        "events": events,
        "final_answer": final_state["draft"],
        "final_decision": final_state["decision"],
        "revision_count": final_state["revisions"],
        "provider": "Groq",
        "model": MODEL,
    }
def run_demo():
    """Run the blog-writing workflow and print each agent's output."""
    topic = input("Enter a topic (example: What is an AI agent?): ").strip()
    if not topic:
        raise ValueError("Topic cannot be empty.")

    print(f"\nModel: {MODEL}")
    print(f"Topic: {topic}")
    result = run_workflow(topic)

    for event in result["events"]:
        if event["agent"] == "writer":
            print("\n--- WRITER ---")
            print(event["draft"])
        elif event["agent"] == "reviewer":
            print("\n--- REVIEWER ---")
            print(f"Decision: {event['decision']}")
            feedback = event["feedback"] or (
                "No changes needed" if event["decision"] == "PASS" else "No feedback supplied"
            )
            print(f"Feedback: {feedback}")
        elif event["agent"] == "reviser":
            print("\n--- REVISER ---")
            print(event["draft"])

    print("\n=== FINAL ANSWER ===")
    print(result["final_answer"])
    print(f"\nFinal decision: {result['final_decision']}")
    print(f"Revisions used: {result['revision_count']}")

if __name__ == "__main__":
    run_demo()