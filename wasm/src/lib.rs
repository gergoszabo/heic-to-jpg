use wasm_bindgen::prelude::*;

/// Convert a HEIC file to JPEG (quality 95).
///
/// `input` is the raw HEIC file bytes. EXIF from the primary image is
/// re-embedded into the output JPEG automatically.
#[wasm_bindgen]
pub fn convert(input: &[u8]) -> Result<Vec<u8>, JsValue> {
    let ctx = heic_rs::context::Context::open(input)
        .map_err(|e| format!("open: {e}"))?;
    let primary = ctx.meta.primary;

    // Portable EXIF, extracted before decoding (the borrow must end first).
    let exif_tiff = match ctx.exif(primary) {
        Ok(Some(tiff)) => Some(tiff.to_vec()),
        Ok(None) => None,
        Err(e) => {
            return Err(JsValue::from_str(&format!("exif: {e}")))
        }
    };

    let img = heic_rs::decode(input, &heic_rs::DecodeOptions::default())
        .map_err(|e| format!("decode: {e}"))?;

    // Normalize to Rgb8.
    let (w, h) = (img.width as usize, img.height as usize);
    let rgb = match img.layout {
        heic_rs::PixelLayout::Rgb8 => img.data,
        other => {
            return Err(JsValue::from_str(&format!(
                "decode: unexpected pixel layout {other:?}"
            )))
        }
    };

    // Encode JPEG at quality 95.
    let mut buf: Vec<u8> = Vec::new();
    let encoder = jpeg_encoder::Encoder::new(&mut buf, 95);
    encoder
        .encode(
            &rgb,
            w as u16,
            h as u16,
            jpeg_encoder::ColorType::Rgb,
        )
        .map_err(|e| JsValue::from_str(&format!("encode: {e}")))?;
    let mut jpg = buf;

    // Re-embed EXIF between SOI and the first DQT marker.
    if let Some(tiff) = exif_tiff {
        let segment = build_exif_segment(&tiff);
        let insert_at = jpg[1..]
            .iter()
            .position(|&b| b == 0xFF)
            .map_or(jpg.len(), |p| p + 1);
        jpg.splice(insert_at..insert_at, segment);
    }

    Ok(jpg)
}

/// Wrap a raw TIFF block in an EXIF APP1 segment.
fn build_exif_segment(tiff: &[u8]) -> Vec<u8> {
    let mut seg = vec![0xFF, 0xE1];
    // APP1 length = itself (2) + "Exif\0\0" (6) + TIFF payload.
    seg.extend_from_slice(&(tiff.len() as u16 + 8).to_be_bytes());
    seg.extend_from_slice(b"Exif\0\0");
    seg.extend_from_slice(tiff);
    seg
}
