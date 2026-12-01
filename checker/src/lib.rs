use std::cell::RefCell;

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static ERROR: RefCell<String> = const { RefCell::new(String::new()) };
}

// The host writes exactly length UTF-8 bytes before calling check. Each check
// gets a fresh Wasm instance; pointers are offsets into its private memory.
#[no_mangle]
pub extern "C" fn prepare(length: usize) -> *mut u8 {
    INPUT.with_borrow_mut(|input| {
        input.resize(length, 0);
        input.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn check() -> usize {
    INPUT.with_borrow(|input| {
        let error = std::str::from_utf8(input)
            .map_err(|e| e.to_string())
            .and_then(kerfettle::compile)
            .err()
            .unwrap_or_default();
        let size = error.len();
        ERROR.with_borrow_mut(|output| *output = error);
        size
    })
}

#[no_mangle]
pub extern "C" fn message() -> *const u8 {
    ERROR.with_borrow(|value| value.as_ptr())
}
