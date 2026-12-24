"""Keep test usage under a cap. One JSON line per agent run: {"what", "usd"}."""
import json
import threading
from pathlib import Path


class Spend:
    def __init__(self, log, cap):
        self.log, self.cap, self.reserved, self.lock = Path(log), cap, 0.0, threading.Lock()

    def total(self):
        lines = self.log.read_text().splitlines() if self.log.exists() else []
        return sum(json.loads(line)["usd"] for line in lines)

    def reserve(self, usd):
        """Set money aside before a run. False means the run could pass the cap."""
        with self.lock:
            if self.total() + self.reserved + usd > self.cap:
                return False
            self.reserved += usd
            return True

    def record(self, what, usd, reserved):
        with self.lock:
            self.reserved -= reserved
            with self.log.open("a") as out:
                out.write(json.dumps({"what": what, "usd": round(usd, 4)}) + "\n")
