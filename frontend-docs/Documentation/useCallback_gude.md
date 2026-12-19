/\*\*
_ Handles image paste from anywhere on the page.
_ Text pastes (e.g. typinh in the prompt textarea) are ignored automatically
_ Wrapped in useCallback so the document listener re-registers only when isLoading changes
_/
const handlePaste = useCallback((e) =>{
if(isLoading) return; // guard: ignore paste while form is submitting

        const items = e.clipboardData?.items;
        if(!items) return;

        // Find the first image item in the clipboard
        const imageItem = Array.from(items).find(
            (item) => item.kind === 'file' && item.type.startsWith('image/')
        );

        if(!imageItem) return; // Non-image paste (text, etc.) -- let browser handle normally

        // It's an image --> prevent defualt browser behavior and process it
        e.preventDefault();
        const file = imageItem.getAsFile();
        processIncomingFile(file, 'paste');
        //Note: processIncomingFile uses only stable useState setters --> safe to omit from deps
    },[isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

    // Register and clean up global document paste listner
    useEffect(() =>{
        document.addEventListener('paste', handlePaste); // register
        return (()=>{
            document.addEventListener('paste', handlePaste); // cleanup
        });
    }, [handlePaste]); // ← re-runs whenever handlePaste changes

> Problem without useCallback ---------

    - Every time React re-renders the component (e.g. user types in the prompt field, isLoading changes, anything changes state), every function inside the component gets recreated as a brand new function in memory.

    // Re-render #1 → handlePaste lives at memory address 0xAAA
    const handlePaste = (e) => { ... }

    // Re-render #2 → a BRAND NEW handlePaste at memory address 0xBBB
    const handlePaste = (e) => { ... }

    - These two functions do the exact same thing, but React sees them as completely different because they sit at different memory addresses.

> Why that breaks the useEffect listner----

    - The useEffect registers and cleans up the paste listner:

        useEffect(() => {
            document.addEventListener('paste', handlePaste);    // register
            return () => {
                document.removeEventListener('paste', handlePaste); // cleanup
            };
        }, [handlePaste]); // ← re-runs whenever handlePaste changes

    - Without useCallback(), this is what happens on every single re-render

        // Render #1 → register handlePaste_0xAAA on document

        // Render #2 → handlePaste is now 0xBBB (new function)
                → useEffect sees handlePaste changed
                → tries to remove handlePaste_0xBBB  ← WRONG, 0xAAA is still attached!
                → registers handlePaste_0xBBB

        // Render #3 → same cycle repeats...

    - Result: Multiple paste listeners pile up on the document. Every paste fires the handler 2,3,4... times. This is a memory leak.

> What useCallback does-----------

    - useCallback tells React: "only give me a new function when these specific dependencies change".

        const handlePaste = useCallback((e) => {
            if (isLoading) return;
            // ... rest of logic
        }, [isLoading]); // ← only recreate when isLoading changes

    - Now:

        // Render #1 → handlePaste lives at 0xAAA (isLoading = false)

        // Render #2 → user typed in prompt → handlePaste is STILL 0xAAA ✅

        // Render #3 → isLoading changed to true → handlePaste is now 0xBBB (new, correct)
                → old listener removed cleanly, new one registered

> Simple analogy---------

    - Think of handlePaste as a security badge that gets you into a building (the document's paste event):

        - Without useCallback: Every time you sneeze, your badge gets replaces with an identical-looking but different badge. The building now has 10 of your old badges floating around, all letting people in.

        - With useCallback: Your badges only changes when your access level changes (isLoading). The building always has exactly one valid badge.

    - Why isLoading specifically is the dependency

        }, [isLoading]);

        - Insie handlePaste there is this guard:

            if (isLoading) return; // needs the CURRENT value of isLoading

        - If isLoading is not in the dependency array, handlePaste would be created once at mount and forever see isLoading = false (stale closure) ---> meaning paste would still work even while the form is submitting. That would be a bug.

        - So [isLoading] tells useCallback: "only give me a fresh function when isLoading changes, so the gaurd always reads the correct value.
