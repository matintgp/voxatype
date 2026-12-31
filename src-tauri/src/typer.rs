use enigo::{Direction, Enigo, Key, Keyboard, Settings};

/// Types Unicode text directly into whichever window currently has OS focus.
pub fn type_unicode_text(text: &str) -> Result<(), String> {
    if text.trim().is_empty() {
        return Ok(());
    }
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| format!("Enigo init: {e}"))?;
    enigo
        .text(text)
        .map_err(|e| format!("Enigo text failed: {e}"))?;
    Ok(())
}

/// Simulates pressing the Enter/Return key (for voice command: "new line" / "خط جدید").
pub fn press_enter() -> Result<(), String> {
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| format!("Enigo init: {e}"))?;
    enigo
        .key(Key::Return, Direction::Click)
        .map_err(|e| format!("Enigo enter failed: {e}"))?;
    Ok(())
}

/// Simulates pressing Backspace `count` times (for voice command: "undo" / "پاک کن").
pub fn backspace_chars(count: usize) -> Result<(), String> {
    if count == 0 {
        return Ok(());
    }
    let mut enigo = Enigo::new(&Settings::default()).map_err(|e| format!("Enigo init: {e}"))?;
    for _ in 0..count.min(160) {
        enigo
            .key(Key::Backspace, Direction::Click)
            .map_err(|e| format!("Enigo backspace failed: {e}"))?;
    }
    Ok(())
}
