"""
HealthVibe AI - respiratory model training entry point.

This file used to print fixed "results" without training anything. It now runs the real
training script (train_respiratory_model.py), which writes the model and its measured results.

    python ml_models/training_pipeline.py
"""

import os
import random
import runpy
from pathlib import Path

RANDOM_SEED = 42


def enforce_deterministic_environment(seed: int = RANDOM_SEED) -> None:
    """Fix every random source and use one numeric thread, so a rerun gives the same model."""
    os.environ["PYTHONHASHSEED"] = str(seed)
    random.seed(seed)
    import numpy as np
    from threadpoolctl import threadpool_limits

    np.random.seed(seed)
    threadpool_limits(limits=1)


if __name__ == "__main__":
    enforce_deterministic_environment()
    runpy.run_path(str(Path(__file__).with_name("train_respiratory_model.py")), run_name="__main__")
