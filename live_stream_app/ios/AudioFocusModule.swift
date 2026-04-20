//
//  AudioFocusModule.swift
//  JamRack
//
//  Created by Anirudh Jakhmola on 03/12/24.
//

import Foundation
import AVFoundation
import React
@objc(AudioFocusModule)
class AudioFocusModule: RCTEventEmitter {
override init() {
 super.init()
 NotificationCenter.default.addObserver(self, selector: #selector(handleAudioInterruption), name: AVAudioSession.interruptionNotification, object: nil)
 }
deinit {
 NotificationCenter.default.removeObserver(self, name: AVAudioSession.interruptionNotification, object: nil)
 }
@objc
 func requestAudioFocus() {
 do {
 try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])
 try AVAudioSession.sharedInstance().setActive(true)
 } catch {
 print("Failed to set audio session category.")
 }
 }
@objc
 func abandonAudioFocus() {
 do {
 try AVAudioSession.sharedInstance().setActive(false)
 } catch {
 print("Failed to deactivate audio session.")
 }
 }
@objc
 func handleAudioInterruption(notification: Notification) {
 guard let userInfo = notification.userInfo,
 let typeValue = userInfo[AVAudioSessionInterruptionTypeKey] as? UInt,
 let type = AVAudioSession.InterruptionType(rawValue: typeValue) else {
 return
 }
if type == .began {
 sendEvent(withName: "AUDIO_FOCUS_LOSS", body: nil)
 } else if type == .ended {
 sendEvent(withName: "AUDIO_FOCUS_GAIN", body: nil)
 }
 }
override func supportedEvents() -> [String]! {
 return ["AUDIO_FOCUS_GAIN", "AUDIO_FOCUS_LOSS"]
 }
override static func requiresMainQueueSetup() -> Bool {
 return true
 }
}
