import { Button, Dialog } from 'glisse';

const WelcomeModal = ({ open, onStart }) => {
  return (
    <Dialog
      data-testid="welcome-modal"
      open={open}
      onOpenChange={(next) => {
        if (!next) onStart();
      }}
      dismissible={false}
      title={
        <span className="flex items-start flex-col justify-start gap-3">
          <img
            src="/favicon.svg"
            alt=""
            width="48"
            height="48"
            className="h-12 w-12 shrink-0"
            style={{ filter: "drop-shadow(0 8px 16px rgba(2, 6, 23, 0.45))" }}
          />
          <span>Welcome!</span>
        </span>
      }
      description="Pick a color formula, then press Start. Regenerate with the button or the space key, lock the colors you like, and click any HEX or RGB value to copy it."
      actions={
        <Button data-testid="start-button" variant="filled" onClick={onStart}>
          Start
        </Button>
      }
    />
  );
};

export default WelcomeModal;
