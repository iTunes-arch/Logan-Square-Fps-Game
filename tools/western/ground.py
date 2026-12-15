"""Street map texture over Western's city plane (asphalt, walks, lawns,
lane paint, crosswalks), drawn by California's citytex.ground() from
Western's streets. Run: python3 tools/western/ground.py"""

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'california'))
import importlib.util  # noqa: E402

_spec = importlib.util.spec_from_file_location('city', os.path.join(HERE, 'city.py'))
_spec.loader.exec_module(importlib.util.module_from_spec(_spec))  # installs sys.modules['city']
import textures as tx  # noqa: E402

tx.OUT = os.path.join(HERE, '..', '..', 'src', 'assets', 'western', 'tex')
import citytex  # noqa: E402

citytex.ground()
