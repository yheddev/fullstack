import pytest

from app.schemas import ErrorResponse, ValidationErrorResponse


def test_validation_schema_for_all_routes(client):
    document = client.get("/openapi.json").json()
    schemas = document["components"]["schemas"]
    validation = schemas["ValidationErrorResponse"]
    assert validation["properties"]["detail"]["type"] == "string"
    assert set(validation["required"]) == {"detail", "errors"}
    assert validation["properties"]["errors"] == {
        "type": "array",
        "items": {"$ref": "#/components/schemas/ValidationErrorItem"},
        "title": "Errors",
    }
    item = schemas["ValidationErrorItem"]
    assert set(item["required"]) == {"field", "message"}
    assert all(item["properties"][field]["type"] == "string" for field in item["required"])
    for path in document["paths"].values():
        for operation in path.values():
            schema = operation["responses"]["422"]["content"]["application/json"]["schema"]
            assert schema == {"$ref": "#/components/schemas/ValidationErrorResponse"}


@pytest.mark.parametrize("method,path,body,field", [
    ("POST", "/api/profiles", {}, "body.name"),
    ("GET", "/api/profiles/0", None, "path.profile_id"),
    ("GET", "/api/measurements?limit=0", None, "query.limit"),
])
def test_actual_validation_response(client, method, path, body, field):
    response = client.request(method, path, json=body)
    assert response.status_code == 422
    data = response.json()
    assert data["detail"] == "Проверьте поля запроса"
    assert data["errors"][0]["field"] == field
    assert ValidationErrorResponse.model_validate(data).model_dump() == data


def test_delete_profile_error_contract(client, profile_id):
    document = client.get("/openapi.json").json()
    responses = document["paths"]["/api/profiles/{profile_id}"]["delete"]["responses"]
    for status in ("404", "409"):
        assert responses[status]["content"]["application/json"]["schema"] == {
            "$ref": "#/components/schemas/ErrorResponse",
        }
    assert document["components"]["schemas"]["ErrorResponse"]["properties"]["detail"]["type"] == "string"
    measurement = client.post("/api/measurements", json={
        "profile_id": profile_id, "type": "pulse", "value": 72,
        "measured_at": "2026-11-08T09:00:00Z",
    })
    assert measurement.status_code == 201
    conflict = client.delete(f"/api/profiles/{profile_id}")
    assert conflict.status_code == 409
    assert ErrorResponse.model_validate(conflict.json()).model_dump() == conflict.json()
    assert "удалите его измерения" in conflict.json()["detail"]
    assert client.delete(f"/api/measurements/{measurement.json()['id']}").status_code == 204
    deleted = client.delete(f"/api/profiles/{profile_id}")
    assert deleted.status_code == 204 and deleted.content == b""
    missing = client.delete(f"/api/profiles/{profile_id}")
    assert missing.status_code == 404
    assert missing.json() == {"detail": "Профиль не найден"}
