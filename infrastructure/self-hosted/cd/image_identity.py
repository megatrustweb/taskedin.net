"""Bind portable config/layer digests to native classic/OCI image identities."""
from dataclasses import dataclass
from pathlib import Path
from types import MappingProxyType

from contract import SERVICES, exact_keys, hex_string, require

MANIFEST_TYPES = {"application/vnd.oci.image.manifest.v1+json",
                  "application/vnd.docker.distribution.manifest.v2+json"}
INDEX_TYPES = {"application/vnd.oci.image.index.v1+json",
               "application/vnd.docker.distribution.manifest.list.v2+json"}
CONFIG_TYPES = {"application/vnd.oci.image.config.v1+json", "application/vnd.docker.container.image.v1+json"}
LAYER_TYPES = {"application/vnd.oci.image.layer.v1.tar", "application/vnd.oci.image.layer.v1.tar+gzip",
               "application/vnd.docker.image.rootfs.diff.tar", "application/vnd.docker.image.rootfs.diff.tar.gzip"}


@dataclass(frozen=True)
class StoredFile:
    digest: str
    size: int
    diff_id: str


@dataclass(frozen=True)
class ImageIdentity:
    config_id: str
    native_ids: frozenset
    diff_ids: tuple


class ValidatedImages(int):
    def __new__(cls, expanded, commit, identities, archive, checksum):
        result = int.__new__(cls, expanded)
        result.commit, result.identities = commit, MappingProxyType(identities)
        result.archive, result.archive_sha256 = Path(archive).resolve(), checksum
        return result

    def matches(self, manifest, archive=None):
        return (self.commit == manifest["commit"] and set(self.identities) == set(manifest["images"]) and
                self.archive_sha256 == manifest["imagesArchive"]["sha256"] and
                all(value.config_id == manifest["images"][key]["id"] for key, value in self.identities.items()) and
                (archive is None or self.archive == Path(archive).resolve()))


def descriptor_name(value, files, types):
    require(isinstance(value, dict) and set(value) <= {"mediaType", "digest", "size", "annotations", "platform"},
            "Unsupported OCI descriptor")
    identity = value.get("digest")
    require(value.get("mediaType") in types and isinstance(identity, str) and identity.startswith("sha256:") and
            hex_string(identity[7:], 64), "Unsupported OCI descriptor digest/type")
    name = "blobs/" + identity.replace(":", "/")
    require(name in files and type(value.get("size")) is int and value["size"] == files[name].size,
            "OCI descriptor size mismatch")
    require(identity == files[name].digest, "OCI descriptor digest mismatch")
    if "platform" in value:
        require(value["platform"] == {"os": "linux", "architecture": "amd64"}, "Unsupported OCI platform")
    return name


def index_descriptors(metadata, files):
    if "index.json" not in metadata:
        return []
    index = metadata["index.json"]
    require(isinstance(index, dict) and set(index) <= {"schemaVersion", "mediaType", "manifests"} and
            index.get("mediaType", "application/vnd.oci.image.index.v1+json") in INDEX_TYPES and
            index.get("schemaVersion") == 2 and isinstance(index.get("manifests"), list) and
            len(index["manifests"]) == 5, "Unexpected OCI index")
    for descriptor in index["manifests"]:
        descriptor_name(descriptor, files, MANIFEST_TYPES | INDEX_TYPES)
    return index["manifests"]


def nested_descriptors(descriptors, metadata, files):
    children = []
    for descriptor in descriptors:
        if descriptor["mediaType"] not in INDEX_TYPES:
            continue
        value = metadata[descriptor_name(descriptor, files, INDEX_TYPES)]
        require(isinstance(value, dict) and set(value) <= {"schemaVersion", "mediaType", "manifests", "annotations"} and
                value.get("mediaType", descriptor["mediaType"]) == descriptor["mediaType"] and
                value.get("schemaVersion") == 2 and isinstance(value.get("manifests"), list) and
                len(value["manifests"]) == 1, "Expected exactly one OCI platform manifest")
        child = value["manifests"][0]
        descriptor_name(child, files, MANIFEST_TYPES)
        require(child.get("platform") == {"os": "linux", "architecture": "amd64"}, "Unsupported OCI platform")
        children.append(child)
    return children


def saved_records(metadata, files, commit):
    records = metadata.get("manifest.json")
    require(isinstance(records, list) and len(records) == 5, "Expected exactly five saved images")
    expected = {f"taskedin-staging/{service}:{commit}": service for service in SERVICES}
    result = {}
    for record in records:
        exact_keys(record, ("Config", "RepoTags", "Layers"))
        tags = record["RepoTags"]
        require(isinstance(tags, list) and len(tags) == 1 and isinstance(tags[0], str) and
                tags[0] in expected and tags[0] not in result, "Unexpected saved image tags")
        config, layers = record["Config"], record["Layers"]
        require(isinstance(config, str) and config in files, "Missing image configuration")
        require(isinstance(layers, list) and all(isinstance(layer, str) and layer in files for layer in layers),
                "Missing image layer")
        result[tags[0]] = {"service": expected[tags[0]], "config": config, "layers": layers}
    require(set(result) == set(expected), "Missing saved image")
    return result


def check_annotations(descriptor, tag, config_id, commit, *, require_tag=True):
    annotations = descriptor.get("annotations", {})
    require(isinstance(annotations, dict) and all(isinstance(value, str) for value in annotations.values()),
            "Invalid OCI annotations")
    names = {tag, "docker.io/" + tag}
    image_name = annotations.get("io.containerd.image.name")
    ref_name = annotations.get("org.opencontainers.image.ref.name")
    require(image_name is None or image_name in names, "OCI annotation image tag mismatch")
    require(ref_name is None or ref_name in names or (ref_name == commit and (image_name in names or not require_tag)),
            "OCI annotation reference tag mismatch")
    require(not require_tag or image_name in names or ref_name in names, "OCI descriptor lacks exact image tag binding")
    require("config.digest" not in annotations or annotations["config.digest"] == config_id,
            "OCI annotation config digest mismatch")


def build_identities(records, descriptors, metadata, files, commit):
    identities, by_config = {}, {}
    for tag, record in records.items():
        name = record["config"]
        config = metadata[name]
        require(isinstance(config, dict) and config.get("os") == "linux" and config.get("architecture") == "amd64",
                "Unsupported image platform")
        settings, rootfs = config.get("config"), config.get("rootfs")
        require(isinstance(settings, dict) and isinstance(settings.get("Labels"), dict) and
                settings["Labels"].get("org.opencontainers.image.revision") == commit, "Saved image revision mismatch")
        require(isinstance(rootfs, dict) and rootfs.get("type") == "layers" and
                isinstance(rootfs.get("diff_ids"), list) and
                rootfs["diff_ids"] == [files[layer].diff_id for layer in record["layers"]],
                "Saved rootfs layer DiffID mismatch")
        config_id = files[name].digest
        require(config_id not in by_config, "Image configurations must be distinct")
        by_config[config_id] = tag
        identities[record["service"]] = ImageIdentity(config_id, frozenset({config_id}), tuple(rootfs["diff_ids"]))
    seen = set()
    for target in descriptors:
        target_name = descriptor_name(target, files, MANIFEST_TYPES | INDEX_TYPES)
        manifest_descriptor = target
        if target["mediaType"] in INDEX_TYPES:
            manifest_descriptor = metadata[target_name]["manifests"][0]
        value = metadata[descriptor_name(manifest_descriptor, files, MANIFEST_TYPES)]
        require(isinstance(value, dict) and set(value) <= {"schemaVersion", "mediaType", "config", "layers", "annotations"} and
                value.get("mediaType", manifest_descriptor["mediaType"]) == manifest_descriptor["mediaType"] and
                value.get("schemaVersion") == 2 and isinstance(value.get("config"), dict) and
                isinstance(value.get("layers"), list), "Invalid OCI image manifest")
        config = value["config"]
        config_name = descriptor_name(config, files, CONFIG_TYPES)
        config_id = files[config_name].digest
        require(config_id in by_config and config_id not in seen, "Unexpected OCI image config")
        tag = by_config[config_id]
        record = records[tag]
        check_annotations(target, tag, config_id, commit)
        if manifest_descriptor is not target:
            check_annotations(manifest_descriptor, tag, config_id, commit, require_tag=False)
        layers = [descriptor_name(layer, files, LAYER_TYPES) for layer in value["layers"]]
        require(layers == record["layers"] and config_name == record["config"], "OCI image layer/config binding mismatch")
        identity = identities[record["service"]]
        native = identity.native_ids | {target["digest"], manifest_descriptor["digest"]}
        identities[record["service"]] = ImageIdentity(config_id, frozenset(native), identity.diff_ids)
        seen.add(config_id)
    require(not descriptors or seen == set(by_config), "Missing OCI image")
    return identities


def bind_loaded_image(value, identity, tag, commit):
    require(isinstance(value, dict) and value.get("Id") in identity.native_ids and
            isinstance(value.get("RepoTags"), list) and tag in value["RepoTags"] and
            value.get("Os") == "linux" and value.get("Architecture") == "amd64" and
            value.get("Revision") == commit, "Loaded image identity mismatch")
    rootfs = value.get("RootFS")
    layers = rootfs.get("Layers") if isinstance(rootfs, dict) else None
    if layers is None and not identity.diff_ids:
        layers = []
    require(isinstance(rootfs, dict) and rootfs.get("Type") == "layers" and
            layers == list(identity.diff_ids), "Loaded image rootfs mismatch")
    return value["Id"]
