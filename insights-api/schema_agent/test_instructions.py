def test_instructions_returns_string():
    import importlib.util
    import os

    # load the instructions module directly by file path to avoid package path issues
    base = os.path.dirname(__file__)
    path = os.path.join(base, 'instructions.py')
    spec = importlib.util.spec_from_file_location('schema_agent_instructions', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    s = mod.return_instructions_root()
    assert isinstance(s, str)
    # should mention JSON and tables
    assert 'JSON' in s or 'json' in s
    assert 'tables' in s
