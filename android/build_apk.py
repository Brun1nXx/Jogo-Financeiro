#!/usr/bin/env python3
"""
InvestQuest — gerador do APK (build nativo sem Android SDK).

Pipeline:
  1. baixa as ferramentas (ECJ, android.jar, aapt2, D8, zipalign) — cache em .apk-tools/
  2. compila android/MainActivity.java (ECJ)
  3. gera classes.dex (D8)
  4. empacota recursos + assets do jogo (aapt2)
  5. injeta o dex no APK
  6. assina (v1 JAR signing, SHA-256, RSA 2048)
  7. alinha (zipalign) e salva em dist/

Uso: python3 android/build_apk.py
Requisitos: python3, openssl, rede (1ª execução) e um JRE (jdk4py via pip se não houver java).
"""
import base64
import hashlib
import io
import os
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS = ROOT / '.apk-tools'
DIST = ROOT / 'dist'
ANDROID = ROOT / 'android'

VERSION = '3.0'
VERSION_CODE = int(os.environ.get('APK_VERSION_CODE', '3'))
APK_NAME = f'InvestQuest-v{VERSION}.apk'

# Fontes das ferramentas (GitHub API — binários commitados em repositórios)
FERRAMENTAS = {
    'ecj.jar': {
        'tipo': 'npm',
        'url': 'https://registry.npmjs.org/@vscjava/java-language-server/-/java-language-server-0.1.2.tgz',
        'interno': 'package/server/plugins/org.eclipse.jdt.core.compiler.batch_3.45.0.v20260224-0835.jar',
    },
    'android.jar': {
        'tipo': 'raw',
        'url': 'https://api.github.com/repos/Reginer/aosp-android-jar/contents/android-28/android.jar',
    },
    'aapt2': {
        'tipo': 'raw',
        'url': 'https://api.github.com/repos/VindroidH/prebuilt-binaries-aapt-aapt_64-aapt2-aapt2_64-windows-linux-macosx/contents/linux/aapt2_64.zip',
        'interno': 'aapt2_64',
        'zip': True,
    },
    'r8.jar': {
        'tipo': 'raw',
        'url': 'https://api.github.com/repos/LineageOS/android_prebuilts_r8/contents/r8-master.jar',
    },
    'zipalign': {
        'tipo': 'raw',
        'url': 'https://api.github.com/repos/LineageOS/android_prebuilts_build-tools/contents/linux-x86/bin/zipalign?ref=lineage-21.0',
    },
}

# Bibliotecas necessárias para o zipalign rodar
LIBS_ZIPALIGN = ['libc++.so', 'libbase.so', 'libziparchive.so', 'libz-host.so', 'liblog.so', 'libprotobuf-cpp-full.so']
LIBS_URL = 'https://api.github.com/repos/LineageOS/android_prebuilts_build-tools/contents/linux-x86/lib64/{}?ref=lineage-21.0'


def log(msg):
    print(f'  {msg}', flush=True)


def baixar(url, destino):
    destino.parent.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(url, headers={'Accept': 'application/vnd.github.raw', 'User-Agent': 'investquest-build'})
    log(f'baixando {url.split("/")[-2] if "?" not in url else url.split("/")[-2]}…')
    with urllib.request.urlopen(req, timeout=120) as r, open(destino, 'wb') as f:
        shutil.copyfileobj(r, f)


def garantir_ferramentas():
    TOOLS.mkdir(exist_ok=True)
    for nome, cfg in FERRAMENTAS.items():
        destino = TOOLS / nome
        if destino.exists() and destino.stat().st_size > 1000:
            continue
        bruto = TOOLS / (nome + '.bruto')
        baixar(cfg['url'], bruto)
        if cfg.get('tipo') == 'npm':
            with tarfile.open(bruto, 'r:gz') as arquivo:
                with arquivo.extractfile(cfg['interno']) as src, open(destino, 'wb') as out:
                    shutil.copyfileobj(src, out)
            bruto.unlink()
        elif cfg.get('zip'):
            with zipfile.ZipFile(bruto) as z:
                with z.open(cfg['interno']) as src, open(destino, 'wb') as out:
                    shutil.copyfileobj(src, out)
            bruto.unlink()
        elif cfg.get('interno'):
            with zipfile.ZipFile(bruto) as z:
                with z.open(cfg['interno']) as src, open(destino, 'wb') as out:
                    shutil.copyfileobj(src, out)
            bruto.unlink()
        else:
            bruto.rename(destino)
        if nome in ('aapt2', 'zipalign'):
            os.chmod(destino, 0o755)
    # libs do zipalign
    libdir = TOOLS / 'lib64'
    libdir.mkdir(exist_ok=True)
    for lib in LIBS_ZIPALIGN:
        destino = libdir / lib
        if not (destino.exists() and destino.stat().st_size > 1000):
            baixar(LIBS_URL.format(lib), destino)
    log('ferramentas prontas em .apk-tools/')


def achar_java():
    env = os.environ.get('JAVA')
    if env:
        return env
    j = shutil.which('java')
    if j:
        return j
    # jdk4py (pip install jdk4py)
    try:
        import jdk4py  # noqa
        return str(Path(jdk4py.JAVA_HOME) / 'bin' / 'java')
    except Exception:
        pass
    candidatos = list(Path('/tmp').glob('imgenv/lib/python*/site-packages/jdk4py/java-runtime/bin/java'))
    if candidatos:
        return str(candidatos[0])
    sys.exit('ERRO: java não encontrado. Instale um JRE ou: pip install jdk4py')


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        print(r.stdout)
        print(r.stderr)
        sys.exit(f'ERRO ao executar: {" ".join(map(str, cmd))}')
    return r


def gerar_icone_res():
    """Gera android/res/mipmap-*/ic_launcher.png a partir do ícone oficial."""
    try:
        from PIL import Image
    except ImportError:
        log('PIL indisponível — usa ícone já existente em android/res/ se houver')
        return
    origem = ROOT / 'icons' / 'icon-512.png'
    if not origem.exists():
        return
    img = Image.open(origem)
    for dens, tam in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        pasta = ANDROID / 'res' / f'mipmap-{dens}'
        pasta.mkdir(parents=True, exist_ok=True)
        img.resize((tam, tam), Image.LANCZOS).save(pasta / 'ic_launcher.png', optimize=True)
    log('ícones mipmap gerados')


def compilar_java(java, work: Path):
    log('compilando MainActivity.java (ECJ)…')
    classes = work / 'classes'
    classes.mkdir(exist_ok=True)
    run([
        java, '-jar', str(TOOLS / 'ecj.jar'),
        '-source', '11', '-target', '11',
        '-classpath', str(TOOLS / 'android.jar'),
        '-d', str(classes),
        str(ANDROID / 'MainActivity.java'),
    ])
    return classes


def gerar_dex(java, classes: Path, work: Path):
    log('gerando classes.dex (D8)…')
    dexdir = work / 'dex'
    dexdir.mkdir(exist_ok=True)
    run([
        java, '-cp', str(TOOLS / 'r8.jar'), 'com.android.tools.r8.D8',
        '--release', '--min-api', '24',
        '--lib', str(TOOLS / 'android.jar'),
        '--output', str(dexdir),
        *sorted(str(p) for p in classes.rglob('*.class')),
    ])
    dex = dexdir / 'classes.dex'
    if not dex.exists():
        sys.exit('ERRO: classes.dex não foi gerado')
    return dex


def empacotar(work: Path, dex: Path) -> Path:
    log('empacotando recursos + assets (aapt2)…')
    # staging de assets: só o jogo (evita embutir dist/, .apk-tools/, .git etc.)
    assets = work / 'assets'
    assets.mkdir(exist_ok=True)
    for item in ['index.html', 'styles.css', 'manifest.json', 'sw.js']:
        shutil.copy(ROOT / item, assets / item)
    for pasta in ['js', 'icons']:
        destino = assets / pasta
        if destino.exists():
            shutil.rmtree(destino)
        shutil.copytree(ROOT / pasta, destino)

    res = ANDROID / 'res'
    base = work / 'base.apk'
    cmd = [
        str(TOOLS / 'aapt2'), 'link',
        '--manifest', str(ANDROID / 'AndroidManifest.xml'),
        '-I', str(TOOLS / 'android.jar'),
        '-A', str(assets),
        '-o', str(base),
        '--min-sdk-version', '24',
        '--target-sdk-version', '28',
        '--version-code', str(VERSION_CODE),
        '--version-name', VERSION,
        '--auto-add-overlay',
    ]
    if res.exists():
        res_zip = work / 'res.zip'
        run([str(TOOLS / 'aapt2'), 'compile', '--dir', str(res), '-o', str(res_zip)])
        cmd += ['-R', str(res_zip)]
    run(cmd)

    log('injetando classes.dex…')
    saida = work / 'com-dex.apk'
    with zipfile.ZipFile(base) as zin, zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            if item.filename == 'classes.dex':
                continue
            zout.writestr(item, zin.read(item.filename))
        zout.write(dex, 'classes.dex')
    return saida


def validar_credenciais_assinatura(key: Path, cert: Path):
    chave_publica = subprocess.run(
        ['openssl', 'pkey', '-in', str(key), '-pubout'],
        capture_output=True, text=True,
    )
    if chave_publica.returncode != 0:
        sys.exit('ERRO: APK_SIGNING_PRIVATE_KEY inválida. Configure a chave privada original em PEM, sem senha.')

    certificado_publico = subprocess.run(
        ['openssl', 'x509', '-in', str(cert), '-pubkey', '-noout'],
        capture_output=True, text=True,
    )
    if certificado_publico.returncode != 0:
        sys.exit('ERRO: APK_SIGNING_CERTIFICATE inválido. Configure o certificado X.509 original em PEM.')

    if chave_publica.stdout != certificado_publico.stdout:
        sys.exit('ERRO: APK_SIGNING_PRIVATE_KEY e APK_SIGNING_CERTIFICATE não formam o mesmo par.')


def assinar_v1(apk: Path, saida: Path):
    log('assinando APK (v1 JAR signing, RSA 2048 + SHA-256)…')
    work = Path(tempfile.mkdtemp(prefix='.apk-sign-', dir=ROOT))
    key = work / 'key.pem'
    cert = work / 'cert.pem'
    signing_key = os.environ.get('APK_SIGNING_PRIVATE_KEY')
    signing_cert = os.environ.get('APK_SIGNING_CERTIFICATE')
    if bool(signing_key) != bool(signing_cert):
        sys.exit('ERRO: defina APK_SIGNING_PRIVATE_KEY e APK_SIGNING_CERTIFICATE juntos')
    if signing_key and signing_cert:
        key.write_text(signing_key, encoding='ascii')
        cert.write_text(signing_cert, encoding='ascii')
        os.chmod(key, 0o600)
        os.chmod(cert, 0o600)
    else:
        run(['openssl', 'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '7300',
             '-keyout', str(key), '-out', str(cert),
             '-subj', '/C=BR/O=InvestQuest/CN=InvestQuest'])

    validar_credenciais_assinatura(key, cert)

    zin = zipfile.ZipFile(apk)
    entradas = [(i, zin.read(i.filename)) for i in zin.infolist()
                if not i.filename.upper().startswith('META-INF/')]
    zin.close()

    def b64(h):
        return base64.b64encode(h)  # bytes

    # MANIFEST.MF
    manifest = b'Manifest-Version: 1.0\r\nCreated-By: InvestQuest Builder\r\n\r\n'
    secoes = {}
    for info, data in entradas:
        digest = b64(hashlib.sha256(data).digest())
        sec = f'Name: {info.filename}\r\nSHA-256-Digest: {digest.decode("ascii")}\r\n\r\n'.encode()
        secoes[info.filename] = sec
        manifest += sec

    # CERT.SF
    sf = (b'Signature-Version: 1.0\r\nCreated-By: InvestQuest Builder\r\n'
          b'SHA-256-Digest-Manifest: ' + b64(hashlib.sha256(manifest).digest()) + b'\r\n\r\n')
    for nome, sec in secoes.items():
        sf += (f'Name: {nome}\r\nSHA-256-Digest: '.encode()
               + b64(hashlib.sha256(sec).digest()) + b'\r\n\r\n')

    sf_path = work / 'CERT.SF'
    sf_path.write_bytes(sf)
    rsa_path = work / 'CERT.RSA'
    run(['openssl', 'smime', '-sign', '-md', 'sha256', '-binary',
         '-in', str(sf_path), '-out', str(rsa_path), '-outform', 'DER',
         '-signer', str(cert), '-inkey', str(key), '-nodetach', '-noattr'])

    with zipfile.ZipFile(apk) as zin, zipfile.ZipFile(saida, 'w', zipfile.ZIP_DEFLATED) as zout:
        zout.writestr('META-INF/MANIFEST.MF', manifest, zipfile.ZIP_DEFLATED)
        zout.writestr('META-INF/CERT.SF', sf, zipfile.ZIP_DEFLATED)
        zout.writestr('META-INF/CERT.RSA', rsa_path.read_bytes(), zipfile.ZIP_DEFLATED)
        for info, data in entradas:
            zout.writestr(info, data)

    shutil.rmtree(work, ignore_errors=True)


def alinhar(apk: Path, saida: Path):
    zipalign = TOOLS / 'zipalign'
    if zipalign.exists():
        log('zipalign…')
        env = dict(os.environ, LD_LIBRARY_PATH=str(TOOLS / 'lib64'))
        r = subprocess.run([str(zipalign), '-f', '4', str(apk), str(saida)],
                           capture_output=True, text=True, env=env)
        if r.returncode == 0:
            return saida
        log(f'zipalign falhou ({r.stderr.strip()[:80]}) — seguindo sem alinhar')
    shutil.copy(apk, saida)
    return saida


def main():
    print('== InvestQuest: build do APK ==')
    garantir_ferramentas()
    java = achar_java()
    log(f'java: {java}')

    gerar_icone_res()

    with tempfile.TemporaryDirectory(prefix='.apk-build-', dir=ROOT) as tmp:
        work = Path(tmp)
        classes = compilar_java(java, work)
        dex = gerar_dex(java, classes, work)
        empacotado = empacotar(work, dex)
        assinado = work / 'assinado.apk'
        assinar_v1(empacotado, assinado)

        DIST.mkdir(exist_ok=True)
        final = DIST / APK_NAME
        alinhar(assinado, final)

    tamanho = final.stat().st_size / (1024 * 1024)
    print(f'\n✅ APK gerado: {final} ({tamanho:.1f} MB)')
    print('   instale no Android: transfira o arquivo e abra (ativar "fontes desconhecidas").')


if __name__ == '__main__':
    main()
