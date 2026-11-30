"""Local HTTP regression; all DB calls mocked, no production writes."""
import os
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ['JWT_SECRET'] = 'local-test-only-secret-not-used-in-production-123'
from fastapi.testclient import TestClient
from backend.main import app
from backend import db, security

client = TestClient(app)
with patch.object(db, 'fetch_all', return_value=[]) as fetch:
    assert client.get('/dashboard/sentimiento-distribucion').status_code in (401, 403)
    fetch.assert_not_called()
token = security.create_token('local-test', 'admin')
headers = {'Authorization': f'Bearer {token}'}
with patch.object(db, 'fetch_all', return_value=[]) as fetch:
    response = client.get('/dashboard/explorar?agrupar_por=sentimiento&sentimiento=sin_valoracion', headers=headers)
    assert response.status_code == 200, response.text
    assert fetch.call_args.args[1] == ('sin_valoracion',)
    assert client.get('/dashboard/explorar?agrupar_por=tema&sentimiento=invalid', headers=headers).status_code == 400
with patch.object(db, 'fetch_one', return_value={'positivo': 30, 'neutral': 5, 'negativo': 10, 'sin_valoracion': 15}):
    response = client.get('/dashboard/sentimiento-distribucion', headers=headers)
    assert response.status_code == 200
    assert response.json()['datos'][-1] == {'categoria': 'sin_valoracion', 'total': 15}
with patch.object(db, 'fetch_one', return_value={'total_usuarios': 0, 'total_interacciones': 0, 'total_dispositivos': 0, 'usuarios_con_consentimiento': 0, 'sentimiento_promedio': None, 'participantes_30d': 0}):
    response = client.get('/dashboard/kpis', headers=headers)
    assert response.status_code == 200
    assert response.json()['participantes_30d'] == 0
    assert response.json()['sentimiento_promedio'] is None
# El CRUD se demuestra por Postman; el dashboard no lo expone. Un token de otro
# rol no debe poder escribir ni llegar a la base de datos.
reader = {'Authorization': f"Bearer {security.create_token('local-test', 'moderador')}"}
admin = {'Authorization': f"Bearer {security.create_token('local-test', 'administrador')}"}
with patch.object(db, 'connection') as connection:
    assert client.post('/datos/interacciones', json={'id_usuario': 'U000001'}, headers=reader).status_code == 403
    assert client.put('/datos/interacciones/I-test', json={'texto': 'prueba'}, headers=reader).status_code == 403
    assert client.delete('/datos/interacciones/I-test', headers=reader).status_code == 403
    connection.assert_not_called()
    cursor = connection.return_value.__enter__.return_value.cursor.return_value.__enter__.return_value
    cursor.fetchone.return_value = None
    assert client.delete('/datos/interacciones/I-test', headers=admin).status_code == 404
    connection.assert_called_once()

print('PASS local HTTP: authentication, null category/filter, invalid filter, empty KPI response, admin-only writes')
