import pytest
import pytest_asyncio
from unittest.mock import AsyncMock, MagicMock, patch
import asyncio

from app.agents.state import AgentState


class TestSupervisorRouter:
    """Supervisor Tests - SG-001 through SG-008"""

    @pytest.mark.asyncio
    async def test_sg_001_route_to_catalog_agent(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "catalog_agent"
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="What laptops do you have?")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "catalog_agent"

    @pytest.mark.asyncio
    async def test_sg_002_route_to_tool_agent(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "tool_agent"
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="What's my order status?")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "tool_agent"

    @pytest.mark.asyncio
    async def test_sg_003_route_to_finish(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "FINISH"
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="Hello")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "FINISH"

    @pytest.mark.asyncio
    async def test_sg_004_empty_messages_fallback(self):
        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[])

        result = await supervisor_node(state)

        assert result["next_agent"] == "FINISH"

    @pytest.mark.asyncio
    async def test_sg_005_invalid_route_fallback_to_finish(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "INVALID_AGENT"
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="Some query")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "FINISH"

    @pytest.mark.asyncio
    async def test_sg_006_route_with_extra_whitespace(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "  catalog_agent  "
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="Show me products")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "catalog_agent"

    @pytest.mark.asyncio
    async def test_sg_007_route_with_quotes_stripped(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = '"tool_agent"'
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="Check order")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert result["next_agent"] == "tool_agent"

    @pytest.mark.asyncio
    async def test_sg_008_includes_routed_model(self):
        from app.agents import supervisor as sp

        original = sp.supervisor_module

        class MockModule:
            def __call__(self, user_query):
                result = MagicMock()
                result.next_agent = "catalog_agent"
                return result

        sp.supervisor_module = MockModule()

        from app.agents.supervisor import supervisor_node

        state = AgentState(messages=[MagicMock(content="What do you have?")])
        result = await supervisor_node(state)

        sp.supervisor_module = original
        assert "routed_model" in result

    @pytest.mark.asyncio
    async def test_sg_009_finish_node_returns_assistant_message_instead_of_echo(self):
        from app.agents.graph import finish_node, router_edge
        from langchain_core.messages import AIMessage, HumanMessage

        assert router_edge({"next_agent": "FINISH"}) == "finish_node"

        result = await finish_node(
            AgentState(messages=[HumanMessage(content="hello")], next_agent="FINISH", sender="supervisor")
        )
        assert len(result["messages"]) == 1
        assert isinstance(result["messages"][0], AIMessage)
        assert result["messages"][0].content != "hello"
