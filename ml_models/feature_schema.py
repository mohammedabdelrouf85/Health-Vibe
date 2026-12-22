"""Input contract for the respiratory model (#146). Unknown values are None, never a default."""
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class RespiratoryFeatures(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=False)

    age: Optional[float] = Field(None, ge=0, le=130)
    sex: Optional[Literal["male", "female"]] = None
    spo2: Optional[float] = Field(None, ge=50, le=100)
    respiratory_rate: Optional[float] = Field(None, ge=5, le=60)
    temperature: Optional[float] = Field(None, ge=34, le=43)
    heart_rate: Optional[float] = Field(None, ge=20, le=250)
    symptom_days: Optional[float] = Field(None, ge=0, le=365)
    dyspnea: Optional[bool] = None
    chest_pain: Optional[bool] = None
    cough: Optional[Literal["none", "mild", "moderate", "severe"]] = None
    progression: Optional[Literal["improving", "stable", "worsening"]] = None
    asthma: Optional[bool] = None
    copd: Optional[bool] = None
    smoking: Optional[bool] = None
    pregnancy: Optional[bool] = None
    cardiovascular: Optional[bool] = None
    diabetes: Optional[bool] = None
    # Accepted and stored, but not used by the model: the training data has no such columns.
    height_cm: Optional[float] = Field(None, ge=50, le=250)
    weight_kg: Optional[float] = Field(None, ge=2, le=400)
    bmi: Optional[float] = Field(None, ge=5, le=150)


NUMERIC = ["age", "spo2", "respiratory_rate", "temperature", "heart_rate", "symptom_days"]
BINARY = ["dyspnea", "chest_pain", "asthma", "copd", "smoking", "pregnancy", "cardiovascular", "diabetes"]
ORDINAL = {"cough": ["none", "mild", "moderate", "severe"], "progression": ["improving", "stable", "worsening"]}
AUXILIARY = ["height_cm", "weight_kg", "bmi"]
# "sex" is used for the fairness audit only, not as a predictor.
FEATURES = NUMERIC + BINARY + list(ORDINAL)
MEASUREMENTS = ["spo2", "respiratory_rate", "temperature", "heart_rate"]


def from_dataset(record: dict) -> dict:
    d, v, s, c = record["demographics"], record["vitals"], record["symptoms"], record["comorbidities"]
    return RespiratoryFeatures(
        age=d.get("age"), sex=d.get("sex"), spo2=v.get("oxygenLevel"), respiratory_rate=v.get("respiratoryRate"),
        temperature=v.get("temperature"), heart_rate=v.get("heartRate"), symptom_days=s.get("symptomDurationDays"),
        dyspnea=s.get("breathingDifficulty"), chest_pain=s.get("chestPain"), cough=s.get("coughLevel"),
        progression=s.get("symptomProgression"), asthma=c.get("asthma"), copd=c.get("copd"), smoking=c.get("smoking"),
        pregnancy=c.get("pregnancy"), cardiovascular=c.get("cardiovascular"), diabetes=c.get("diabetes"),
    ).model_dump()


def to_numeric(row: dict) -> list:
    """One model row; None becomes NaN so the fitted imputer handles it."""
    nan = float("nan")
    out = [nan if row[k] is None else float(row[k]) for k in NUMERIC + BINARY]
    return out + [nan if row[k] is None else float(levels.index(row[k])) for k, levels in ORDINAL.items()]
