from livekit.agents import Agent

class DynamicAgent(Agent):

        def __init__(self, config: dict, user_id:str):
            instructions = config.get("instruction", "You are a helpful assistant")
                
            super().__init__(instructions=instructions)

            self.config = config
            self.user_id = user_id


