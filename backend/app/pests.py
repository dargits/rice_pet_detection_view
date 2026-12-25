"""Thông tin phòng trị theo tên lớp của model, trả về ở GET /pests.

Trường nào để trống thì frontend dùng dữ liệu có sẵn của nó.
Ví dụ: "brown_plant_hopper": {"name": "Rầy nâu", "description": "...", "prevention": "..."}
"""
PEST_INFO: dict[str, dict[str, str]] = {}
