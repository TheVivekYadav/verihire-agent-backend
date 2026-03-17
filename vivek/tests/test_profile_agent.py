import pytest
from unittest.mock import AsyncMock, MagicMock, patch, PropertyMock
from livekit.agents import RunContext
from profile_agent import ProfileBuilderAgent, ProfileData

@pytest.fixture
def mock_user_context():
    """Fixture for RunContext with ProfileData"""
    context = MagicMock(spec=RunContext)
    context.userdata = ProfileData()
    return context

@pytest.fixture
def agent():
    """Fixture for ProfileBuilderAgent"""
    with patch("profile_agent.logger"):  # Mock logger to avoid clutter
        return ProfileBuilderAgent(user_id="test_user_123")

@pytest.mark.asyncio
async def test_initialization(agent):
    assert agent.user_id == "test_user_123"

@pytest.mark.asyncio
async def test_save_basic_info(agent, mock_user_context):
    agent._save_to_backend = AsyncMock()
    
    result = await agent.save_basic_info(
        mock_user_context,
        name="Abhyuday Rai",
        email="Abhyuday@verihire.live"
    )
    
    assert mock_user_context.userdata.name == "Abhyuday Rai"
    assert mock_user_context.userdata.email == "Abhyuday@verihire.live"
    agent._save_to_backend.assert_called_once_with(mock_user_context.userdata)
    assert "Abhyuday Rai" in result

@pytest.mark.asyncio
async def test_add_skill(agent, mock_user_context):
    agent._save_to_backend = AsyncMock()
    
    # Test adding new skill
    result = await agent.add_skill(mock_user_context, skill="Python")
    assert "Python" in mock_user_context.userdata.skills
    agent._save_to_backend.assert_called_once()
    assert "Added Python" in result
    
    # Test duplicate skill
    agent._save_to_backend.reset_mock()
    result_dup = await agent.add_skill(mock_user_context, skill="Python")
    assert len(mock_user_context.userdata.skills) == 1
    agent._save_to_backend.assert_not_called()
    assert "already mentioned" in result_dup

@pytest.mark.asyncio
async def test_add_experience(agent, mock_user_context):
    agent._save_to_backend = AsyncMock()
    
    result = await agent.add_experience(
        mock_user_context,
        company="Verihire Live",
        role="Developer",
        duration="2 years",
        description="Wrote code"
    )
    
    assert len(mock_user_context.userdata.experience) == 1
    exp = mock_user_context.userdata.experience[0]
    assert exp["company"] == "Verihire Live"
    assert exp["role"] == "Developer"
    agent._save_to_backend.assert_called_once()
    assert "Developer at Verihire Live" in result

@pytest.mark.asyncio
async def test_add_education(agent, mock_user_context):
    agent._save_to_backend = AsyncMock()
    
    result = await agent.add_education(
        mock_user_context,
        institution="University",
        degree="BTech",
        field="CSE",
        year="2025"
    )
    
    assert len(mock_user_context.userdata.education) == 1
    edu = mock_user_context.userdata.education[0]
    assert edu["institution"] == "University"
    assert edu["degree"] == "BTech"
    agent._save_to_backend.assert_called_once()
    assert "BTech in CSE" in result

@pytest.mark.asyncio
async def test_finalize_profile(agent, mock_user_context):
    agent._save_to_backend = AsyncMock(return_value={"nodes": []})
    agent._send_graph_update = AsyncMock()
    
    # Mock the session property
    with patch('profile_agent.ProfileBuilderAgent.session', new_callable=PropertyMock) as mock_session_prop:
        mock_session = MagicMock()
        mock_session.generate_reply = AsyncMock()
        mock_session_prop.return_value = mock_session
        
        await agent.finalize_profile(mock_user_context)
        
        agent._save_to_backend.assert_called_once()
        agent._send_graph_update.assert_called_once()
        mock_session.generate_reply.assert_called_once()
