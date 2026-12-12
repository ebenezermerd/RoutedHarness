"""Harbor agent adapter: Harbor's built in `pi` agent plus the routed-harness plugin.

Harbor 0.28.0 has no option to load a Pi extension, so this subclass installs Pi exactly as the
built in adapter does, then copies the plugin into Pi's global extension folder, where Pi
auto discovers it (`~/.pi/agent/extensions/<name>/index.ts`). Nothing else is changed.

Use:  harbor run --agent-import-path harness.routed_pi:RoutedPi ...
"""
from pathlib import Path
from harbor.agents.installed.pi import Pi

PLUGIN_DIR = Path(__file__).resolve().parent.parent / "plugin"


class RoutedPi(Pi):
    @staticmethod
    def name() -> str:
        return "pi-routed-harness"

    async def install(self, environment) -> None:
        await super().install(environment)
        await environment.upload_dir(PLUGIN_DIR, "/tmp/routed-harness-plugin")
        # models.json defines the two pool models (Pi 0.74.0 does not know them). Keys are read from
        # the environment by name, never written into this file.
        await self.exec_as_agent(
            environment,
            command=(
                "mkdir -p ~/.pi/agent/extensions && rm -rf ~/.pi/agent/extensions/routed-harness && "
                "cp -r /tmp/routed-harness-plugin ~/.pi/agent/extensions/routed-harness && "
                "cp /tmp/routed-harness-plugin/models.json ~/.pi/agent/models.json && "
                "ls ~/.pi/agent/extensions/routed-harness/index.ts ~/.pi/agent/models.json"
            ),
        )
