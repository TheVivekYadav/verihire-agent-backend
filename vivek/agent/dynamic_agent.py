from livekit.agents import Agent


class DynamicAgent(Agent):
    """Configuration-driven agent built from a VoiceAgentConfig dict.

    NOTE: This class is currently unused.  All live agent sessions go through
    :class:`generic_agent.GenericAgent` which handles tools and on-enter
    webhooks.  DynamicAgent is kept here for reference.

    The config dict must use the field name ``customInstructions`` (not
    ``instruction``) to match the VoiceAgentConfig MongoDB schema.
    """

    def __init__(self, config: dict, user_id: str):
        # Field name MUST be "customInstructions" to match the DB schema.
        instructions = config.get("customInstructions", "You are a helpful assistant.")

        super().__init__(instructions=instructions)

        self.config = config
        self.user_id = user_id

