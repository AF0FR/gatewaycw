import os
import re
import unittest
from datetime import UTC, datetime, timedelta
from unittest.mock import patch
from uuid import uuid4

import psycopg
from fastapi.testclient import TestClient

from api.index import app
from app.routes import community, gcw_log, membership, research


@unittest.skipUnless(os.getenv("GCW_TEST_URL"), "Requires disposable PostgreSQL")
class CommunityTests(unittest.TestCase):
    root = "/api/gateway-cw"
    base = root + "/community"
    operator = {"Authorization": "Bearer operator"}

    def setUp(self):
        schema = "test_" + uuid4().hex
        dsn = os.environ["GCW_TEST_URL"]
        with psycopg.connect(dsn) as conn:
            conn.execute("create schema " + schema)

        def cleanup():
            with psycopg.connect(dsn) as conn:
                conn.execute("drop schema " + schema + " cascade")

        self.addCleanup(cleanup)
        self.enterContext(patch.dict(os.environ, GCW_OPERATOR_KEY="operator"))
        for module in (membership, gcw_log, community, research):
            self.enterContext(patch.object(module, "get_connection", lambda: psycopg.connect(
                dsn, options="-c search_path=" + schema)))
            module.initialize()
            module.initialize()
        self.enterContext(patch.multiple(membership, SMTP_FROM_EMAIL="sender@example.org",
                                         SMTP_NOTIFICATION_EMAIL="", SITE="https://testserver", FOUNDER=""))
        self.mail = self.enterContext(patch.object(membership, "deliver"))
        self.client = self.enterContext(TestClient(app, base_url="https://testserver"))

    def signup(self):
        endpoint = self.root + "/membership"
        response = self.client.post(endpoint + "/request", json={
            "name": "Test Member", "email": "member@example.org", "callsign": "K0ABC"})
        self.assertEqual(response.status_code, 202)
        token = re.search(r"#member=(\S+)", self.mail.call_args.args[0].get_content())[1]
        response = self.client.post(endpoint + "/confirm", json={"token": token})
        self.assertEqual(response.status_code, 200)
        self.assertIn("HttpOnly", response.headers["set-cookie"])
        self.assertIn("Secure", response.headers["set-cookie"])
        self.mail.reset_mock()

    def test_directory_and_mail(self):
        me = self.base + "/me"
        directory = self.base + "/directory"
        news = self.base + "/notices"
        self.assertEqual(self.client.get(me).status_code, 401)
        self.signup()
        self.assertFalse(self.client.get(me).json()["listed"])
        self.assertEqual(self.client.get(directory).json(), [])
        self.client.put(me, json={"listed": True, "subscribed": True})
        self.assertEqual(self.client.get(directory).json(), [
            {"name":"Test Member", "callsign":"K0ABC", "number":"0002"}])
        payload = {"title":"New net", "body":"Tuesday", "email":True}
        self.assertEqual(self.client.post(news, json=payload).status_code, 401)
        self.assertEqual(self.client.post(news, json=payload, headers=self.operator).json()["queued"], 1)
        self.mail.assert_called_once()
        self.assertEqual(str(self.mail.call_args.args[0]["To"]), "member@example.org")
        notice = news + "/" + str(self.client.get(news).json()[0]["id"])
        self.assertEqual(self.client.delete(notice).status_code, 401)
        self.client.delete(notice, headers=self.operator)
        self.assertEqual(self.client.get(news).json(), [])
        self.client.put(me, json={"listed": False, "subscribed": False})
        self.assertEqual(self.client.get(directory).json(), [])
        self.assertEqual(self.client.post(news, json=payload, headers=self.operator).json()["queued"], 0)
        self.client.delete(me)
        self.assertEqual(self.client.get(me).status_code, 401)

    def test_deferred_delivery_and_opt_out(self):
        self.signup()
        me = self.base + "/me"
        queue = self.base + "/outbox"
        self.assertEqual(self.client.get(queue).status_code, 401)
        self.assertEqual(self.client.post(queue).status_code, 401)
        self.client.put(me, json={"listed": False, "subscribed": True})
        self.mail.side_effect = OSError()
        self.client.post(self.base + "/notices", headers=self.operator,
                         json={"title":"Event", "body":"Schedule", "email":True})
        self.assertEqual(self.client.get(queue, headers=self.operator).json(),
                         {"pending":1, "ready":0, "failed":0})
        self.client.put(me, json={"listed": False, "subscribed": False})
        self.assertEqual(self.client.post(queue, headers=self.operator).json()["pending"], 0)
        self.mail.assert_called_once()

    def test_archive_and_participation(self):
        self.signup()
        nets = self.base + "/nets"
        def publish(**update):
            return self.client.put(self.root+"/activity", headers=self.operator, json=update).json()
        scheduled = publish(frequency="7.055", starts_at=(datetime.now(UTC)+timedelta(hours=1)).isoformat())
        publish(session=scheduled["session"])
        self.assertEqual(self.client.get(nets).json(), [])
        live = publish(frequency="7.055", message="Test dispatch")
        self.assertEqual(self.client.get(nets).json(), [])
        publish(session=live["session"])
        item, = self.client.get(nets).json()
        self.assertEqual(item["message"], "Test dispatch")
        url = nets + "/" + str(item["id"]) + "/attendance"
        data = {"member":"k0abc", "present":True}
        self.assertEqual(self.client.put(url, json=data).status_code, 401)
        for member in ("k0abc", "0002"):
            data["member"] = member
            self.assertEqual(self.client.put(url, headers=self.operator, json=data).json()["number"], "0002")
        self.assertEqual(self.client.get(nets).json()[0]["count"], 1)
        self.assertEqual(len(self.client.get(self.base+"/me").json()["attendance"]), 1)
        roster = url.replace("attendance","roster")
        payload = {"calls":["K0ABC","k0abc","W1XYZ"]}
        self.assertEqual(self.client.post(roster,json=payload).status_code,401)
        preview = self.client.post(roster,json=payload,headers=self.operator).json()
        self.assertEqual(preview["existing"],["K0ABC"])
        self.assertEqual(preview["unknown"],["W1XYZ"])
        special = url.replace("attendance","special?special=true")
        self.assertEqual(self.client.put(special,headers=self.operator).status_code,200)
        self.assertTrue(self.client.get(self.base+"/me").json()["attendance"][0]["special"])
        public = self.base+"/participation"
        self.assertEqual(self.client.get(public).json(),{"leaders":[],"grids":[]})
        prefs = dict(listed=True,subscribed=False,grid="EM48",ranked=True)
        self.client.put(self.base+"/me",json=prefs)
        board = self.client.get(public).json()
        self.assertEqual(board["leaders"][0]["rank"],1)
        self.assertEqual(board["grids"],[{"grid":"EM48","count":1}])
        self.client.put(self.base+"/me",json=dict(prefs,listed=False))
        self.assertEqual(self.client.get(public).json(),{"leaders":[],"grids":[]})
        data["present"] = False
        self.client.put(url, headers=self.operator, json=data)
        self.assertEqual(self.client.get(self.base+"/me").json()["attendance"], [])
        for added in [1,0]:
            result = self.client.post(roster,json=dict(payload,commit=True),headers=self.operator)
            self.assertEqual(result.json()["added"],added)

        publish(frequency="3.55")
        with community.get_connection() as conn:
            conn.execute("update gcw_nets set ended=now() where frequency='3.55'")
        self.assertEqual(len(self.client.get(nets).json()), 2)

    def test_shifts(self):
        url = self.base+"/shifts"
        start = (datetime.now(UTC)+timedelta(days=1)).replace(minute=0,second=0,microsecond=0)
        shift = dict(starts=start.isoformat(),callsign="K0ABC")
        self.assertEqual(self.client.post(url,json=shift).status_code,401)
        for status in [200,409]:
            self.assertEqual(self.client.post(url,json=shift,headers=self.operator).status_code,status)
        self.assertEqual(self.client.get(url).json()[0]["callsign"],"K0ABC")
        self.client.delete(url,params=shift,headers=self.operator)
        self.assertEqual(self.client.get(url).json(),[])

    def test_operator_roles_and_schedule(self):
        self.signup()
        url = self.root + "/activity"
        dates = {"weekly":"2027-03-16","monthly":"2027-04-06"}
        session = {"Authorization":"Session"}
        with patch.dict(os.environ, GCW_OPERATOR_EMAILS="member@example.org"):
            self.assertEqual(self.client.post(url+"/authorize",headers=self.operator).status_code,401)
            self.assertEqual(self.client.post(url+"/authorize",headers=session).headers["x-operator-role"],"operator")
            self.assertEqual(self.client.put(url+"/schedule",headers=session,json=dates).status_code,403)
            self.assertEqual(self.client.get(self.base+"/outbox",headers=session).status_code,403)
            self.assertEqual(self.client.put(url,headers=session,json={"frequency":"7.055"}).status_code,200)
        with patch.dict(os.environ, GCW_ADMIN_EMAILS="member@example.org"):
            self.assertEqual(self.client.put(url+"/schedule", headers=session, json=dates).json()["schedule"],dates)
            self.assertEqual(self.client.get(url).json()["schedule"],dates)
            dates["monthly"]="2027-04-13"
            self.assertEqual(self.client.put(url+"/schedule",headers=session,json=dates).status_code,422)
            self.client.delete(self.base+"/me")
            self.assertEqual(self.client.post(url+"/authorize",headers=session).status_code,401)

    def test_unsubscribe(self):
        self.signup()
        me = self.base + "/me"
        self.client.put(me, json={"listed":True, "subscribed":True})
        self.client.post(self.base+"/notices", headers=self.operator,
                         json={"title":"Update", "body":"Schedule", "email":True})
        token = re.search(r"#unsubscribe=(\S+)",self.mail.call_args.args[0].get_content())[1]
        self.client.post(self.base+"/unsubscribe",json={"token":token})
        profile = self.client.get(me).json()
        self.assertTrue(profile["listed"])
        self.assertFalse(profile["subscribed"])

    @patch.dict(os.environ, GCW_REQUESTS_PER_HOUR="1")
    def test_request_limits(self):
        url = self.root + "/membership/request"
        self.assertEqual(self.client.post(url,json={"email":"one@example.org"}).status_code,202)
        self.assertEqual(self.client.post(url,json={"email":"two@example.org"}).status_code,429)
        with TestClient(app,client=("192.0.2.7",1234)) as other:
            self.assertEqual(other.post(url,json={"email":"two@example.org"}).status_code,202)

    def test_first_visit_from_signin(self):
        self.assertIsNone(self.client.get(self.base+"/me?optional=true").json())
        self.assertEqual(self.client.get(self.base+"/me").status_code,401)
        url = self.root+"/membership/request"
        data = {"email":"new@example.org"}
        self.assertEqual(self.client.post(url,json=data).status_code,202)
        self.mail.assert_not_called()
        signup = dict(data,name="New Member")
        self.assertEqual(self.client.post(url,json=signup).status_code,202)
        self.mail.assert_called_once()
        token = re.search(r"#member=(\S+)",self.mail.call_args.args[0].get_content())[1]
        limited = self.client.post(url,json=signup)
        self.assertEqual(limited.status_code,429)
        self.assertTrue(0 < int(limited.headers["retry-after"]) <= 300)
        self.assertEqual(self.client.post(url,json=data).status_code,202)
        self.assertEqual(self.client.post(self.root+"/membership/confirm",json={"token":token}).status_code,200)

    def test_optional_progress(self):
        self.signup()
        url = self.base + "/practice"
        attempt = dict(score=85, number=2, daily=True)
        self.assertIsNone(self.client.get(url).json())
        self.assertEqual(self.client.post(url,json=attempt).status_code,403)
        self.client.put(self.base+"/me",json=dict(sync=True,listed=False,subscribed=False))
        self.client.post(url,json=attempt)
        self.client.post(url,json=attempt)
        self.client.post(url,json=dict(attempt,daily=False,score=90))
        progress = self.client.get(url).json()["progress"]
        self.assertEqual((progress["attempts"],progress["total"],progress["best"]),(2,175,90))
        self.assertEqual(self.client.post(url,json=dict(attempt,number=3)).status_code,403)

    def test_private_research_queue(self):
        from base64 import b64encode
        url = self.root + "/research"
        pdf = b"%PDF-1.4\nexample"
        data = dict(context="Oakville 1909", source="Family archive",
                    permission="Do not publish", attachment=b64encode(pdf).decode())
        self.assertEqual(self.client.post(url,json=data).status_code,401)
        self.signup()
        self.assertEqual(self.client.post(url,json=dict(data,attachment="YWJj")).status_code,422)
        result = self.client.post(url,json=data)
        self.assertEqual(result.status_code,201)
        item = url + "/" + str(result.json()["id"])
        with patch.dict(os.environ,GCW_OPERATOR_EMAILS="member@example.org"):
            for path in (url,item+"/attachment"):
                self.assertEqual(self.client.get(path,headers={"Authorization":"Session"}).status_code,403)
        lead, = self.client.get(url,headers=self.operator).json()
        self.assertEqual(lead["permission"],data["permission"])
        download = self.client.get(item+"/attachment",headers=self.operator)
        self.assertEqual(download.content,pdf)
        self.assertIn("attachment",download.headers["content-disposition"])
        self.client.put(item+"?reviewed=true",headers=self.operator)
        self.assertEqual(self.client.get(url,headers=self.operator).json(),[])
        self.assertEqual(len(self.client.get(url+"?reviewed=true",headers=self.operator).json()),1)
        for _ in range(4):
            self.assertEqual(self.client.post(url,json=data).status_code,201)
        self.assertEqual(self.client.post(url,json=data).status_code,429)
