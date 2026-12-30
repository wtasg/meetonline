import { useState, useEffect } from "react";
import { Badge, Input, Stack } from "@wtasnorg/ui";

function EditableValue({ initialValue, onChangeFn, valueType, klass }) {
    const [localValue, setLocalValue] = useState(initialValue || "");
    const [dirty, setDirty] = useState(false);

    function onValueChange() {
        setDirty(false);
        onChangeFn(localValue.trim());
    }

    useEffect(() => {
        setLocalValue(initialValue || "");
    }, [initialValue]);

    return (
        <Stack direction="row" align="center" gap="sm" className={`editable ${klass || ""}`}>
            <Input
                type={valueType || "text"}
                onChange={e => { setDirty(true); setLocalValue(e.target.value); }}
                onKeyDown={(e) => { if (e.key === "Enter" && localValue.length > 0) onValueChange(); }}
                value={localValue}
                className={`editable-input ${dirty ? "editable-input--dirty" : ""}`}
            />
            {dirty && <Badge variant="warning" size="sm">*</Badge>}
        </Stack>
    );
}

export {
    EditableValue
};
