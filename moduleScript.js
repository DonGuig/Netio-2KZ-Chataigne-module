// Chataigne doesn't notify the script when an HTTP request fails or times out,
// so we detect it ourselves : if a status request gets no answer in time, the device is offline.
var requestPending = false;
var timeSinceRequest = 0; // seconds
var timeoutMargin = 1; // seconds, added to the module's "Timeout" parameter

function init() {
  updateNetioIP(); // also sends a first status request
  script.setUpdateRate(1);
}

function moduleParameterChanged(param) {
  script.log(param.name + " parameter changed");

  if (param.isParameter()) {
    if (param.name === "ipAddress") {
      updateNetioIP();
    }
  }
}

function moduleValueChanged(value) {}

// Here are the callback functions for the commands

function changeState(output, state) {
  if (state) {
    actionString = "1";
  } else {
    actionString = "0";
  }
  var payload =
    '{"Outputs":[{"ID":"' +
    "" + output +
    '","Action":' +
    actionString +
    "}]}";
  var params = {};
  params.dataType = "json";
  params.extraHeaders = "Content-Type: text/plain";
  params.payload = payload;

  local.sendPOST("", params);
}

function requestStatus() {
  // don't restart the countdown if we are already waiting for an answer
  if (!requestPending) {
    requestPending = true;
    timeSinceRequest = 0;
  }
  local.sendGET("", "json");
}

// Callback function for data received

function dataEvent(data, requestURL) {
  requestPending = false;
  // only a Netio answer counts (not, for example, an error page from another device)
  local.values.connected.set(typeof data.Agent !== "undefined" || typeof data.Outputs !== "undefined");

  // script.log(typeof(obj['params']['switch:0']['apower']));
  if (typeof data.Agent !== "undefined") {
    local.values.model.set(data.Agent.Model);
    local.values.version.set(data.Agent.Version);
    local.values.macAddress.set(data.Agent.MAC);
    local.values.jsonVer.set(data.Agent.JSONVer);
    local.values.time.set(data.Agent.Time);
  }

  if(typeof data.GlobalMeasure !== "undefined"){
    local.values.voltage_V_.set(data.GlobalMeasure.Voltage);
    local.values.frequency_Hz_.set(data.GlobalMeasure.Frequency);
    local.values.totalCurrent_mA_.set(data.GlobalMeasure.TotalCurrent);
    local.values.totalPowerFactor.set(data.GlobalMeasure.TotalPowerFactor);
    local.values.totalLoad_W_.set(data.GlobalMeasure.TotalLoad);
  }

  if(typeof data.Outputs !== "undefined"){
    local.values.output1.nameOf.set(data.Outputs[0].Name);
    local.values.output1.state.set(data.Outputs[0].State);
    local.values.output1.current_mA_.set(data.Outputs[0].Current);
    local.values.output1.load_W_.set(data.Outputs[0].Load);
    local.values.output1.powerFactor.set(data.Outputs[0].PowerFactor);

    local.values.output2.nameOf.set(data.Outputs[1].Name);
    local.values.output2.state.set(data.Outputs[1].State);
    local.values.output2.current_mA_.set(data.Outputs[1].Current);
    local.values.output2.load_W_.set(data.Outputs[1].Load);
    local.values.output2.powerFactor.set(data.Outputs[1].PowerFactor);

  }
}

// utility functions

function updateNetioIP() {
  var path = "http://" + local.parameters.ipAddress.get() + "/netio.json";
  local.parameters.baseAddress.set(path);
  // new address : unknown state until the device answers
  local.values.connected.set(false);
  requestPending = false;
  requestStatus();
}

function update(deltaTime)
{
  if (requestPending) {
    timeSinceRequest += deltaTime;
    // "Timeout" parameter is in milliseconds
    if (timeSinceRequest < local.parameters.timeout.get() / 1000 + timeoutMargin) {
      return; // still waiting, don't pile up requests
    }
    // no answer in time : device is offline
    local.values.connected.set(false);
    requestPending = false;
  }
  requestStatus();
}
