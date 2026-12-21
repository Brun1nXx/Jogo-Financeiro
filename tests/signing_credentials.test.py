import importlib.util
import subprocess
import tempfile
import unittest
from pathlib import Path


BUILD_SCRIPT = Path(__file__).resolve().parents[1] / 'android' / 'build_apk.py'
SPEC = importlib.util.spec_from_file_location('build_apk', BUILD_SCRIPT)
BUILD_APK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILD_APK)


class SigningCredentialsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary_directory = tempfile.TemporaryDirectory()
        cls.directory = Path(cls.temporary_directory.name)
        cls.key = cls.directory / 'original-key.pem'
        cls.cert = cls.directory / 'original-cert.pem'
        cls.other_key = cls.directory / 'other-key.pem'
        cls.other_cert = cls.directory / 'other-cert.pem'
        cls.create_certificate_pair(cls.key, cls.cert)
        cls.create_certificate_pair(cls.other_key, cls.other_cert)

    @classmethod
    def tearDownClass(cls):
        cls.temporary_directory.cleanup()

    @classmethod
    def create_certificate_pair(cls, key, cert):
        subprocess.run(
            [
                'openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
                '-days', '1', '-keyout', str(key), '-out', str(cert),
                '-subj', '/CN=InvestQuest signing test',
            ],
            check=True,
            capture_output=True,
            text=True,
        )

    def test_accepts_matching_key_and_certificate(self):
        BUILD_APK.validar_credenciais_assinatura(self.key, self.cert)

    def test_rejects_mismatched_key_and_certificate(self):
        with self.assertRaisesRegex(SystemExit, 'não formam o mesmo par'):
            BUILD_APK.validar_credenciais_assinatura(self.key, self.other_cert)

    def test_rejects_invalid_certificate(self):
        invalid_cert = self.directory / 'invalid-cert.pem'
        invalid_cert.write_text('not a certificate', encoding='ascii')

        with self.assertRaisesRegex(SystemExit, 'CERTIFICATE inválido'):
            BUILD_APK.validar_credenciais_assinatura(self.key, invalid_cert)


if __name__ == '__main__':
    unittest.main()
