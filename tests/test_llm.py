import pytest
from pydantic import BaseModel, ValidationError

from scout.llm import call_with_repair


class Out(BaseModel):
    n: int


class Scripted:
    def __init__(self, *answers):
        self.answers, self.seen = list(answers), []

    def invoke(self, messages):
        self.seen.append(messages)
        a = self.answers.pop(0)
        if isinstance(a, Exception):
            raise a
        return a


def bad():
    try:
        Out(n="x")
    except ValidationError as e:
        return e


def test_good_answer_is_one_call():
    r = Scripted(Out(n=1))
    assert call_with_repair(r, ["m"]).n == 1 and len(r.seen) == 1


def test_bad_answer_is_repaired_with_the_error_text():
    r = Scripted(bad(), Out(n=2))
    assert call_with_repair(r, ["m"]).n == 2
    assert "failed validation" in str(r.seen[1][-1])


def test_still_bad_after_one_repair_raises():
    r = Scripted(bad(), bad())
    with pytest.raises(ValidationError):
        call_with_repair(r, ["m"])
    assert len(r.seen) == 2
