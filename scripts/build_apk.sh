#!/usr/bin/env bash
set -e

# ==============================================================================
# Script de Build do APK Unificado - Estoque Mais (Beta)
# ==============================================================================

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_SRC="${PROJECT_DIR}/app_src"
BUILD_DIR="${PROJECT_DIR}/build"
KEYSTORE="${ESTOQUEMAIS_KEYSTORE:-}"
KEY_ALIAS="${ESTOQUEMAIS_KEY_ALIAS:-}"
KEYSTORE_PASS="${ESTOQUEMAIS_KEYSTORE_PASSWORD:-}"
KEY_PASS="${ESTOQUEMAIS_KEY_PASSWORD:-}"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-}"

VERSION="0.5"
APK_NAME="EstoqueMais-beta-${VERSION}.apk"
UNALIGNED_APK="${BUILD_DIR}/app-unaligned.apk"
FINAL_APK="${PROJECT_DIR}/${APK_NAME}"
DOWNLOADS_APK="${HOME}/Downloads/${APK_NAME}"

echo "==> Iniciando Build do Estoque Mais (Beta ${VERSION})..."

if [[ -z "${KEYSTORE}" || -z "${KEY_ALIAS}" || -z "${KEYSTORE_PASS}" || -z "${KEY_PASS}" ]]; then
  echo "ERRO: configure as variáveis locais ESTOQUEMAIS_KEYSTORE, ESTOQUEMAIS_KEY_ALIAS, ESTOQUEMAIS_KEYSTORE_PASSWORD e ESTOQUEMAIS_KEY_PASSWORD." >&2
  exit 1
fi

if [[ ! -f "${KEYSTORE}" ]]; then
  echo "ERRO: keystore não encontrado no caminho configurado em ESTOQUEMAIS_KEYSTORE." >&2
  exit 1
fi

if [[ -z "${BUILD_TOOLS}" || ! -x "${BUILD_TOOLS}/zipalign" || ! -x "${BUILD_TOOLS}/apksigner" ]]; then
  echo "ERRO: Android Build Tools não encontrados. Configure ANDROID_BUILD_TOOLS com a pasta validada do SDK." >&2
  exit 1
fi

mkdir -p "${BUILD_DIR}"
rm -f "${UNALIGNED_APK}" "${FINAL_APK}"

# 1. Empacotar arquivos do app
echo "==> [1/4] Empacotando APK com zip..."
(cd "${APP_SRC}" && zip -r -D -X -9 "${UNALIGNED_APK}" .)

# 2. Alinhar com zipalign
echo "==> [2/4] Alinhando APK com zipalign (4 bytes)..."
"${BUILD_TOOLS}/zipalign" -f -p 4 "${UNALIGNED_APK}" "${FINAL_APK}"

# 3. Assinar com apksigner (esquemas v1, v2 e v3)
echo "==> [3/4] Assinando APK com apksigner..."
"${BUILD_TOOLS}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-pass "env:ESTOQUEMAIS_KEYSTORE_PASSWORD" \
  --ks-key-alias "${KEY_ALIAS}" \
  --key-pass "env:ESTOQUEMAIS_KEY_PASSWORD" \
  "${FINAL_APK}"

# 4. Verificar assinatura
echo "==> [4/4] Verificando assinatura do APK..."
"${BUILD_TOOLS}/apksigner" verify --verbose "${FINAL_APK}"

# Copiar para Downloads se possível
if cp "${FINAL_APK}" "${DOWNLOADS_APK}" 2>/dev/null; then
  echo "==> APK copiado com sucesso para ${DOWNLOADS_APK}"
else
  echo "==> APK gerado em ${FINAL_APK} (copie manualmente para ~/Downloads se houver restrição de permissão do macOS)"
fi

echo "=============================================================================="
echo "SUCESSO: ${APK_NAME} gerado com sucesso!"
echo "Localização no repositório: ${FINAL_APK}"
echo "=============================================================================="
