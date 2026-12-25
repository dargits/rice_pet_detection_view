"""Lịch sử nhận diện (SQLite). Schema giữ nguyên như notebook nên dùng lại được history.db cũ."""
import json
import sqlite3
import threading
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

SCHEMA = """CREATE TABLE IF NOT EXISTS history(
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, source TEXT, filename TEXT,
    total INTEGER, counts TEXT, detections TEXT, image TEXT, meta TEXT)"""


def to_dict(row, detail=False):
    d = {
        "id": row["id"], "ts": row["ts"], "source": row["source"], "filename": row["filename"],
        "total": row["total"], "counts": json.loads(row["counts"]), "has_image": bool(row["image"]),
        "meta": json.loads(row["meta"] or "{}"),
    }
    if detail:
        d["detections"] = json.loads(row["detections"])
    return d


class History:
    def __init__(self, path: Path, images_dir: Path):
        self.images_dir = images_dir
        self.lock = threading.Lock()
        self.conn = sqlite3.connect(path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        with self.lock, self.conn:
            self.conn.execute(SCHEMA)

    def close(self):
        with self.lock:
            self.conn.close()

    def _all(self, sql, args=()):
        with self.lock:
            return self.conn.execute(sql, args).fetchall()

    def _one(self, sql, args=()):
        with self.lock:
            return self.conn.execute(sql, args).fetchone()

    def add(self, source, filename, dets, counts, meta=None):
        with self.lock, self.conn:
            cur = self.conn.execute(
                "INSERT INTO history(ts,source,filename,total,counts,detections,image,meta) VALUES(?,?,?,?,?,?,?,?)",
                (datetime.now().isoformat(timespec="seconds"), source, filename, sum(counts.values()),
                 json.dumps(counts, ensure_ascii=False), json.dumps(dets), None, json.dumps(meta or {})),
            )
            return cur.lastrowid

    def set_image(self, rid, name):
        with self.lock, self.conn:
            self.conn.execute("UPDATE history SET image=? WHERE id=?", (name, rid))

    def get(self, rid):
        return self._one("SELECT * FROM history WHERE id=?", (rid,))

    def image_path(self, row):
        # DB cũ từ Colab lưu đường dẫn tuyệt đối trên Drive: chỉ lấy tên file.
        if not row["image"]:
            return None
        path = self.images_dir / Path(row["image"]).name
        return path if path.is_file() else None

    def list(self, limit, offset, source):
        where, args = (" WHERE source=?", [source]) if source else ("", [])
        rows = self._all(f"SELECT * FROM history{where} ORDER BY id DESC LIMIT ? OFFSET ?", [*args, limit, offset])
        total = self._one(f"SELECT COUNT(*) FROM history{where}", args)[0]
        return {"total": total, "items": [to_dict(r) for r in rows]}

    def delete(self, row):
        path = self.image_path(row)
        with self.lock, self.conn:
            self.conn.execute("DELETE FROM history WHERE id=?", (row["id"],))
        if path:
            path.unlink(missing_ok=True)

    def rows(self):
        return self._all("SELECT * FROM history ORDER BY id")

    def stats(self):
        rows = self._all("SELECT ts, source, counts FROM history")
        by_cls, by_src, by_day = Counter(), Counter(), defaultdict(Counter)
        for r in rows:
            counts = json.loads(r["counts"])
            by_cls.update(counts)
            by_src[r["source"]] += 1
            by_day[r["ts"][:10]].update(counts)
        return {"records": len(rows), "by_source": dict(by_src), "by_class": dict(by_cls.most_common()),
                "by_day": {d: dict(c) for d, c in sorted(by_day.items())}}
