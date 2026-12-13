import React from "react";
import { Composition } from "remotion";
import { CanadianLawAudit } from "./CanadianLawAudit";
import {
  VIDEO_DURATION_FRAMES,
  VIDEO_FPS,
  VIDEO_HEIGHT,
  VIDEO_WIDTH,
} from "./theme";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="CanadianLawAudit"
      component={CanadianLawAudit}
      durationInFrames={VIDEO_DURATION_FRAMES}
      fps={VIDEO_FPS}
      width={VIDEO_WIDTH}
      height={VIDEO_HEIGHT}
    />
  );
};
