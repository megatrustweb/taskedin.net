#!/usr/bin/env bash
set -euo pipefail

readonly LIBVIPS_VERSION="8.18.8"
readonly LIBVIPS_SHA256="7871fc98498d90879d866b7de46cb52209dc859de7662dd6f596e7b0ff95014b"
readonly LIBVIPS_ARCHIVE="vips-${LIBVIPS_VERSION}.tar.xz"
readonly LIBVIPS_URL="https://github.com/libvips/libvips/releases/download/v${LIBVIPS_VERSION}/${LIBVIPS_ARCHIVE}"
readonly LIBHEIF_VERSION="1.23.6"
readonly LIBHEIF_SHA256="4484346dc5995319dbc11e3a1c35d0a2ec46511ce370900869337fd2c7033125"
readonly LIBHEIF_ARCHIVE="libheif-${LIBHEIF_VERSION}.tar.gz"
readonly LIBHEIF_URL="https://github.com/strukturag/libheif/releases/download/v${LIBHEIF_VERSION}/${LIBHEIF_ARCHIVE}"

apt-get update
apt-get install --yes --no-install-recommends \
  build-essential python3 pkg-config meson ninja-build cmake xz-utils curl ca-certificates \
  libglib2.0-dev libexpat1-dev libjpeg62-turbo-dev libpng-dev libwebp-dev \
  libtiff-dev libheif-dev liblcms2-dev libexif-dev libarchive-dev librsvg2-dev
rm -rf /var/lib/apt/lists/*

export CFLAGS="-O2 -march=x86-64 -mtune=generic"
export CXXFLAGS="${CFLAGS}"
curl --fail --location --silent --show-error "${LIBHEIF_URL}" --output "/tmp/${LIBHEIF_ARCHIVE}"
echo "${LIBHEIF_SHA256}  /tmp/${LIBHEIF_ARCHIVE}" | sha256sum --check --strict
mkdir -p /tmp/libheif-source
tar --extract --gzip --file "/tmp/${LIBHEIF_ARCHIVE}" --directory /tmp/libheif-source --strip-components=1
cmake -S /tmp/libheif-source -B /tmp/libheif-source/build -G Ninja \
  -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/usr/local -DCMAKE_INSTALL_LIBDIR=lib \
  -DCMAKE_C_FLAGS_RELEASE=-DNDEBUG -DCMAKE_CXX_FLAGS_RELEASE=-DNDEBUG \
  -DBUILD_SHARED_LIBS=ON -DBUILD_TESTING=OFF -DBUILD_DOCUMENTATION=OFF \
  -DWITH_EXAMPLES=OFF -DWITH_GDK_PIXBUF=OFF -DENABLE_PLUGIN_LOADING=OFF \
  -DWITH_LIBDE265=ON -DWITH_X265=ON -DWITH_AOM_DECODER=ON -DWITH_AOM_ENCODER=ON \
  -DWITH_X264=OFF -DWITH_OpenH264_DECODER=OFF -DWITH_DAV1D=OFF \
  -DWITH_KVAZAAR=OFF -DWITH_UVG266=OFF -DWITH_VVDEC=OFF -DWITH_VVENC=OFF \
  -DWITH_SvtEnc=OFF -DWITH_RAV1E=OFF -DWITH_JPEG_DECODER=OFF -DWITH_JPEG_ENCODER=OFF \
  -DWITH_OpenJPEG_DECODER=OFF -DWITH_OpenJPEG_ENCODER=OFF -DWITH_FFMPEG_DECODER=OFF \
  -DWITH_OPENJPH_ENCODER=OFF -DWITH_LIBSHARPYUV=OFF -DWITH_UNCOMPRESSED_CODEC=OFF
cmake --build /tmp/libheif-source/build --parallel 2
cmake --install /tmp/libheif-source/build
ldconfig
rm -rf "/tmp/${LIBHEIF_ARCHIVE}" /tmp/libheif-source

curl --fail --location --silent --show-error "${LIBVIPS_URL}" --output "/tmp/${LIBVIPS_ARCHIVE}"
echo "${LIBVIPS_SHA256}  /tmp/${LIBVIPS_ARCHIVE}" | sha256sum --check --strict
mkdir -p /tmp/libvips-source
tar --extract --xz --file "/tmp/${LIBVIPS_ARCHIVE}" --directory /tmp/libvips-source --strip-components=1

meson setup /tmp/libvips-source/build /tmp/libvips-source \
  --buildtype=release --prefix=/usr/local \
  -Dhighway=disabled -Dorc=disabled -Dintrospection=disabled -Dexamples=false \
  -Dmagick=disabled -Dpoppler=disabled -Dpdfium=disabled -Dcgif=disabled \
  -Dimagequant=disabled -Dquantizr=disabled -Djpeg=enabled -Dpng=enabled \
  -Dwebp=enabled -Dtiff=enabled -Dheif=enabled -Drsvg=enabled
meson compile --clean -C /tmp/libvips-source/build
meson install -C /tmp/libvips-source/build
ldconfig
rm -rf "/tmp/${LIBVIPS_ARCHIVE}" /tmp/libvips-source
