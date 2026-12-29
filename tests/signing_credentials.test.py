import base64
import importlib.util
import os
import subprocess
import tempfile
import unittest
import zipfile
from pathlib import Path


BUILD_SCRIPT = Path(__file__).resolve().parents[1] / 'android' / 'build_apk.py'
SPEC = importlib.util.spec_from_file_location('build_apk', BUILD_SCRIPT)
BUILD_APK = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILD_APK)


class SigningCredentialsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temporary_directory = tempfile.TemporaryDirectory(dir=BUILD_SCRIPT.parents[1])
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

    def test_signed_apk_has_valid_manifest_digests(self):
        source = self.directory / 'unsigned.apk'
        signed = self.directory / 'signed.apk'
        with zipfile.ZipFile(source, 'w') as archive:
            archive.writestr('AndroidManifest.xml', b'<manifest />')

        old_key = os.environ.get('APK_SIGNING_PRIVATE_KEY')
        old_cert = os.environ.get('APK_SIGNING_CERTIFICATE')
        os.environ['APK_SIGNING_PRIVATE_KEY'] = self.key.read_text(encoding='ascii')
        os.environ['APK_SIGNING_CERTIFICATE'] = self.cert.read_text(encoding='ascii')
        try:
            BUILD_APK.assinar_v1(source, signed)
        finally:
            if old_key is None:
                os.environ.pop('APK_SIGNING_PRIVATE_KEY', None)
            else:
                os.environ['APK_SIGNING_PRIVATE_KEY'] = old_key
            if old_cert is None:
                os.environ.pop('APK_SIGNING_CERTIFICATE', None)
            else:
                os.environ['APK_SIGNING_CERTIFICATE'] = old_cert

        with zipfile.ZipFile(signed) as archive:
            self.assertEqual(
                archive.namelist()[:3],
                ['META-INF/MANIFEST.MF', 'META-INF/CERT.SF', 'META-INF/CERT.RSA'],
            )
            manifest = archive.read('META-INF/MANIFEST.MF')
        digests = [
            line.partition(b': ')[2]
            for line in manifest.splitlines()
            if line.startswith(b'SHA-256-Digest: ')
        ]
        self.assertTrue(digests)
        for digest in digests:
            self.assertEqual(len(base64.b64decode(digest, validate=True)), 32)


if __name__ == '__main__':
    unittest.main()
