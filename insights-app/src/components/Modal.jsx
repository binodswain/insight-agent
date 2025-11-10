import { useEffect } from "react";
import { X } from "lucide-react";
import "./Modal.css";

/**
 * Reusable Modal Component
 * Supports different types: confirm, prompt, select
 */
export default function Modal({ isOpen, onClose, title, children, type = "info" }) {
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "unset";
        }
        
        return () => {
            document.body.style.overflow = "unset";
        };
    }, [isOpen]);

    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === "Escape" && isOpen) {
                onClose();
            }
        };

        document.addEventListener("keydown", handleEscape);
        return () => document.removeEventListener("keydown", handleEscape);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div 
                className={`modal-content modal-${type}`} 
                onClick={(e) => e.stopPropagation()}
            >
                <div className="modal-header">
                    <h3 className="modal-title">{title}</h3>
                    <button 
                        className="modal-close-btn" 
                        onClick={onClose}
                        aria-label="Close modal"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="modal-body">
                    {children}
                </div>
            </div>
        </div>
    );
}

/**
 * Confirm Dialog - Yes/No confirmation
 */
export function ConfirmModal({ isOpen, onClose, onConfirm, title, message }) {
    const handleConfirm = () => {
        onConfirm();
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} type="confirm">
            <p className="modal-message">{message}</p>
            <div className="modal-actions">
                <button className="modal-btn modal-btn-secondary" onClick={onClose}>
                    Cancel
                </button>
                <button className="modal-btn modal-btn-primary" onClick={handleConfirm}>
                    Confirm
                </button>
            </div>
        </Modal>
    );
}

/**
 * Input Dialog - Single text input
 */
export function InputModal({ isOpen, onClose, onSubmit, title, placeholder, defaultValue = "" }) {
    const handleSubmit = (e) => {
        e.preventDefault();
        const input = e.target.elements.input.value.trim();
        if (input) {
            onSubmit(input);
            onClose();
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} type="input">
            <form onSubmit={handleSubmit}>
                <input
                    type="text"
                    name="input"
                    className="modal-input"
                    placeholder={placeholder}
                    defaultValue={defaultValue}
                    autoFocus
                />
                <div className="modal-actions">
                    <button 
                        type="button" 
                        className="modal-btn modal-btn-secondary" 
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit" 
                        className="modal-btn modal-btn-primary"
                    >
                        Submit
                    </button>
                </div>
            </form>
        </Modal>
    );
}

/**
 * Select Dialog - List selection with radio buttons
 */
export function SelectModal({ isOpen, onClose, onSelect, title, options, message }) {
    const handleSubmit = (e) => {
        e.preventDefault();
        const selected = e.target.elements.selection.value;
        if (selected) {
            onSelect(parseInt(selected));
            onClose();
        }
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title={title} type="select">
            {message && <p className="modal-message">{message}</p>}
            <form onSubmit={handleSubmit}>
                <div className="modal-options">
                    {options.map((option, index) => (
                        <label key={index} className="modal-option">
                            <input
                                type="radio"
                                name="selection"
                                value={index}
                                defaultChecked={index === 0}
                            />
                            <span className="modal-option-label">{option}</span>
                        </label>
                    ))}
                </div>
                <div className="modal-actions">
                    <button 
                        type="button" 
                        className="modal-btn modal-btn-secondary" 
                        onClick={onClose}
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit" 
                        className="modal-btn modal-btn-primary"
                    >
                        Select
                    </button>
                </div>
            </form>
        </Modal>
    );
}
