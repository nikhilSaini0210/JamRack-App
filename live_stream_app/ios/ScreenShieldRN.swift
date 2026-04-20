//
//  ScreenShieldRN.swift
//  JamRack
//
//  Created by Anirudh Jakhmola on 22/11/24.
//

import Foundation
import ScreenShield

@objc(ScreenShieldRN)
class ScreenShieldRN: NSObject {

    @objc func protectScreenRecording() {
        ScreenShield.shared.protectFromScreenRecording()
    }
  
    @objc static func requiresMainQueueSetup() -> Bool {
        return true
    }
}
