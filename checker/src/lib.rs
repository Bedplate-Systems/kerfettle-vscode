use std::cell::RefCell;

thread_local! {
    static INPUT: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static IR: RefCell<String> = const { RefCell::new(String::new()) };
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

fn compile_source(keep_ir: bool) -> usize {
    let (error, ir) = INPUT.with_borrow(|input| {
        let result = std::str::from_utf8(input)
            .map_err(|error| error.to_string())
            .and_then(kerfettle::compile);
        match result {
            Ok(module) if keep_ir => (String::new(), module.ir),
            Ok(_) => (String::new(), String::new()),
            Err(error) => (error, String::new()),
        }
    });
    let size = error.len();
    ERROR.with_borrow_mut(|output| *output = error);
    IR.with_borrow_mut(|output| *output = ir);
    size
}

#[no_mangle]
pub extern "C" fn check() -> usize {
    compile_source(false)
}

#[no_mangle]
pub extern "C" fn emit_ir() -> usize {
    compile_source(true)
}

#[no_mangle]
pub extern "C" fn ir_size() -> usize {
    IR.with_borrow(|output| output.len())
}

#[no_mangle]
pub extern "C" fn ir() -> *const u8 {
    IR.with_borrow(|output| output.as_ptr())
}

#[no_mangle]
pub extern "C" fn message() -> *const u8 {
    ERROR.with_borrow(|value| value.as_ptr())
}
