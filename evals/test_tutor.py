import unittest
from fastapi.testclient import TestClient
from apps.api.main import app, languages
from packages.graph.tutor import tutor, Turn

client = TestClient(app)


def turn(**changes):
    return dict(
        dict(
            text="Coffee", native="en-US", target="es-ES", scenario=0, level="Beginner"
        ),
        **changes
    )


class Tests(unittest.TestCase):
    def test_registry(self):
        self.assertEqual(len(client.get("/api/languages").json()), len(languages))

    def test_routes(self):
        self.assertEqual(
            client.post("/api/turn", json=turn(target="../")).status_code, 422
        )
        self.assertEqual(
            client.post("/api/turn", json=turn(text="x" * 401)).status_code, 422
        )
        self.assertEqual(
            client.post("/api/turn", json=turn(retries=3)).json()["route"], "recap"
        )
        with client.websocket_connect(
            "/api/voice", headers={"origin": "https://localhost"}
        ) as ws:
            ws.send_json(turn())
            self.assertEqual(ws.receive_json()["route"], "drill")

    def test_examples(self):
        for locale, lang in languages.items():
            for i, text in enumerate(lang["phrases"]):
                with self.subTest(locale=locale, i=i):
                    out = tutor.invoke(
                        {"turn": Turn(**turn(target=locale, text=text, scenario=i))}
                    )["result"]
                    self.assertEqual(out["route"], "continue")
                    self.assertIsNone(out["pronunciation_score"])
                    self.assertEqual(out["reply"], text)

    def test_audio(self):
        from packages.speech.azure import analyze

        self.assertEqual(
            client.post("/api/assess?scene=0", content=b"no").status_code, 400
        )
        self.assertTrue(analyze({})["uncertain"])
        word = dict(
            Word="test",
            Phonemes=[dict(Phoneme="t", AccuracyScore=i) for i in (88, 50, 25, 10)],
        )
        out = analyze(
            dict(
                RecognitionStatus="Success", NBest=[dict(Confidence=0.9, Words=[word])]
            )
        )
        self.assertEqual([x["severity"] for x in out["errors"]], [90, 75])
