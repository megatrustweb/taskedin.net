"""Small content-addressed Docker/OCI fixtures with independently hashed layer bytes."""
import gzip
import io
import json
import tarfile

from test_boundary import COMMIT, SERVICES, digest, tar_bytes


def image_fixture(*, nested=False, wrong_diff=False, wrong_annotation=False, wrong_size=False,
                  child_wrong_annotation=False, extra_platform=False):
    files, images, records, descriptors, native, diff_ids = {}, {}, [], [], {}, {}
    for index, service in enumerate(SERVICES):
        layer = tar_bytes({"fixture.txt": service.encode()})
        compressed = gzip.compress(layer, mtime=0)
        diff_id = "sha256:" + digest(layer)
        layer_id = "sha256:" + digest(compressed)
        config = json.dumps({"os": "linux", "architecture": "amd64",
            "rootfs": {"type": "layers", "diff_ids": ["sha256:" + "0" * 64 if wrong_diff and index == 0 else diff_id]},
            "config": {"Labels": {"org.opencontainers.image.revision": COMMIT}, "Cmd": [service]}}).encode()
        config_id = "sha256:" + digest(config)
        config_name = "blobs/" + config_id.replace(":", "/")
        layer_name = "blobs/" + layer_id.replace(":", "/")
        files[config_name], files[layer_name] = config, compressed
        document = {"schemaVersion": 2, "mediaType": "application/vnd.oci.image.manifest.v1+json",
            "config": {"mediaType": "application/vnd.oci.image.config.v1+json", "digest": config_id, "size": len(config)},
            "layers": [{"mediaType": "application/vnd.oci.image.layer.v1.tar+gzip", "digest": layer_id,
                        "size": len(compressed) + (1 if wrong_size and index == 0 else 0)}]}
        raw = json.dumps(document).encode()
        manifest_id = "sha256:" + digest(raw)
        files["blobs/" + manifest_id.replace(":", "/")] = raw
        descriptor = {"mediaType": document["mediaType"], "digest": manifest_id, "size": len(raw)}
        native_ids = {config_id, manifest_id}
        if nested:
            descriptor["platform"] = {"os": "linux", "architecture": "amd64"}
            if child_wrong_annotation and index == 0:
                descriptor["annotations"] = {"io.containerd.image.name": f"docker.io/taskedin-staging/admin:{COMMIT}"}
            children = [descriptor]
            if extra_platform and index == 0:
                children.append({**descriptor, "platform": {"os": "linux", "architecture": "arm64"}})
            wrapper = json.dumps({"schemaVersion": 2, "mediaType": "application/vnd.oci.image.index.v1+json",
                                  "manifests": children}).encode()
            wrapper_id = "sha256:" + digest(wrapper)
            files["blobs/" + wrapper_id.replace(":", "/")] = wrapper
            descriptor = {"mediaType": "application/vnd.oci.image.index.v1+json", "digest": wrapper_id,
                          "size": len(wrapper)}
            native_ids.add(wrapper_id)
        tag = f"taskedin-staging/{service}:{COMMIT}"
        named_service = "admin" if wrong_annotation and index == 0 else service
        descriptor["annotations"] = {"io.containerd.image.name": f"docker.io/taskedin-staging/{named_service}:{COMMIT}",
                                     "org.opencontainers.image.ref.name": COMMIT}
        descriptors.append(descriptor)
        images[service] = {"tag": tag, "id": config_id}
        records.append({"Config": config_name, "RepoTags": [tag], "Layers": [layer_name]})
        native[service], diff_ids[service] = native_ids, (diff_id,)
    files["index.json"] = json.dumps({"schemaVersion": 2, "mediaType": "application/vnd.oci.image.index.v1+json",
                                       "manifests": descriptors}).encode()
    files["manifest.json"] = json.dumps(records).encode()
    raw = tar_bytes(files)
    with tarfile.open(fileobj=io.BytesIO(raw)) as archive:
        end = max(member.offset_data + ((member.size + 511) // 512) * 512 for member in archive)
    data = gzip.compress(raw[:end + 1024], mtime=0)
    manifest = {"schemaVersion": 1, "commit": COMMIT, "runNumber": 5,
                "imagesArchive": {"size": len(data), "sha256": digest(data)}, "sourceArchive": None, "images": images}
    return manifest, data, native, diff_ids
