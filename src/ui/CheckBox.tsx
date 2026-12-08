import { useEffect, useState } from 'preact/hooks'
import { IconCheckBox, IconCheckBoxChecked } from './Icons'
import './CheckBox.css'

export interface CheckBoxProps {
    className?: string
    checked?: boolean
    disabled?: boolean
    label: string
    /** `auto` for text written by the user, whose direction may differ from the UI. */
    labelDir?: 'auto'
    onCheckedChange?: (checked: boolean) => void
}

export const CheckBox: React.FC<CheckBoxProps> = ({
    className,
    checked = false,
    disabled,
    label,
    labelDir,
    onCheckedChange,
}) => {
    const [isChecked, setChecked] = useState(checked)
    const onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = e.currentTarget.checked
        setChecked(newValue)
        onCheckedChange?.(newValue)
    }
    useEffect(() => {
        setChecked(checked)
    }, [checked])
    return (
        <label className={`ce-checkbox ${className ?? ''}`} disabled={disabled}>
            <span className="ce-checkbox-icon">
                <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={onChange}
                    disabled={disabled}
                />
                {isChecked ? <IconCheckBoxChecked /> : <IconCheckBox />}
            </span>
            <span className="ce-checkbox-label" dir={labelDir}>{label}</span>
        </label>
    )
}
