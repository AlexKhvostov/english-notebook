"""Create one app identity and keep its connection code outside the public repository."""
import argparse
import base64
import json
from pathlib import Path
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[2]


def create_device(project_id, api_key, database_url):
    if not project_id.startswith('english-notebook-'):
        raise ValueError('Unexpected project')
    target = ROOT / '.local' / ('firebase-' + project_id + '.json')
    if target.exists():
        value = json.loads(target.read_text(encoding='utf-8'))
        if value['databaseURL'] != database_url:
            raise ValueError('Existing device belongs to another database')
    else:
        req = urllib.request.Request(
            'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + api_key,
            data=b'{"returnSecureToken":true}', headers={'Content-Type':'application/json'}, method='POST')
        try:
            with urllib.request.urlopen(req, timeout=30) as response:
                auth = json.load(response)
        except urllib.error.HTTPError as error:
            raise RuntimeError('Firebase identity setup failed: HTTP ' + str(error.code)) from None
        value = dict(version=1, projectId=project_id, apiKey=api_key,
                     databaseURL=database_url, uid=auth['localId'], refreshToken=auth['refreshToken'])
        value['deviceCode'] = base64.urlsafe_b64encode(json.dumps(value,separators=(',',':')).encode()).decode().rstrip('=')
        target.parent.mkdir(exist_ok=True)
        target.write_text(json.dumps(value,indent=2)+'\n',encoding='utf-8')
    # Only non-secret identifiers may enter command output.
    print(json.dumps({'project':project_id,'uid':value['uid'],'private_file':str(target)}))


if __name__ == '__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--project',required=True)
    parser.add_argument('--api-key',required=True)
    parser.add_argument('--database-url',required=True)
    args=parser.parse_args()
    create_device(args.project,args.api_key,args.database_url)
