from src.core.url_allowlist import CloudinaryAllowlist


def test_cloudinary_allowlist_blocks_ssrf_and_allows_signed_assets() -> None:
    allowlist = CloudinaryAllowlist(cloud_name="demo-cloud")
    assert (
        allowlist.is_allowed(
            "https://res.cloudinary.com/demo-cloud/image/upload/v1/evidence/a.png"
        )
        is True
    )
    assert (
        allowlist.is_allowed(
            "http://res.cloudinary.com/demo-cloud/image/upload/v1/evidence/a.png"
        )
        is False
    )
    assert allowlist.is_allowed("http://169.254.169.254/latest/meta-data/") is False
    assert allowlist.is_allowed("https://evil.example.com/demo-cloud/a.png") is False
    assert (
        allowlist.is_allowed(
            "https://user:pass@res.cloudinary.com/demo-cloud/image/upload/a.png"
        )
        is False
    )
