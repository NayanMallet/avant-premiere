"""Crochets Schemathesis du fuzzing (M7, ADR 0029), chargés par fuzzer.sh."""

import schemathesis


@schemathesis.serializer("audio/wav", "audio/mpeg", "audio/flac", "audio/aiff")
def octets_audio(ctx, value):
    """Un fichier audio part tel quel : l'API vérifie sa signature binaire."""
    return value if isinstance(value, bytes) else str(value).encode()
