from io import BytesIO
from PIL import Image
from test_app import app, login, headers, publish
from test_wbm_timings import linked

def photo(c,previous=''):
    f=BytesIO()
    Image.new('RGB',(40,60)).save(f,'PNG')
    f.seek(0)
    return c.post('/api/files',headers=headers(c),data={'kind':'planner_photo','file':(f,'photo.png'),'previous':previous})

def test_planner_photo_is_private_and_replaceable(app):
    c=login(app)
    other=login(app,'two@example.com')
    publish(c)
    first=photo(c).json['id']
    assert first in c.get('/app').text
    assert first not in other.get('/app').text
    assert c.get('/api/files/'+first).mimetype=='image/jpeg'
    assert other.get('/api/files/'+first).status_code==404
    assert first not in c.get('/api/files').text
    assert first not in c.get('/api/website').text
    site=c.get('/api/website').json
    site['site']['cover']=first
    assert c.put('/api/website',headers=headers(c),json=site).status_code==400
    assert photo(c).status_code==409
    second=photo(c,first).json['id']
    assert c.get('/api/files/'+first).status_code==404
    assert other.delete('/api/files/'+second,headers=headers(other)).status_code==404
    assert c.delete('/api/files/'+second,headers=headers(c)).status_code==200
    assert second not in c.get('/app').text

def test_venue_only_does_not_pause_reminders(app):
    body,machine=linked(app)
    def active():
        return app.test_client().post('/api/integrations/wbm/timings/link',headers=machine,json=body).json['active']
    assert not active()
    c=login(app)
    plan=c.get('/api/state').json
    plan['state']['day']['ceremony']=840
    assert c.put('/api/state',json=plan,headers=headers(c)).status_code==200
    assert active()
