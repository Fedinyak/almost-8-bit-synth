const hasRackOutput = (rack) => Boolean(rack && rack.output);

const hasConnectMethod = (node) =>
  Boolean(node && typeof node.connect === 'function');

const hasDisposeMethod = (target) =>
  Boolean(target && typeof target.dispose === 'function');

const canConnectRackToNode = (rack, targetNode) =>
  hasRackOutput(rack) && hasConnectMethod(targetNode);

const safelyDisconnectRackOutput = (rack) => {
  if (!hasRackOutput(rack)) return;

  try {
    rack.output.disconnect();
  } catch (e) {}
};

/**
 * Собирает внешние методы нативной коммутации для рэка канала
 */
export const createRackRoutingMethods = ({
  rack,
  adapter,
  state,
  canDisconnectFromHardware,
  executeHardwareDisconnect,
}) => {
  rack.connect = (toneNode) => {
    if (canConnectRackToNode(rack, toneNode)) {
      rack.output.connect(toneNode);
    }
    return rack;
  };

  rack.disconnect = () => {
    if (canDisconnectFromHardware(state)) {
      executeHardwareDisconnect(state);
    }
    safelyDisconnectRackOutput(rack);
    return rack;
  };

  rack.dispose = () => {
    rack.disconnect();
    if (hasDisposeMethod(adapter)) {
      adapter.dispose();
    }
  };
};
