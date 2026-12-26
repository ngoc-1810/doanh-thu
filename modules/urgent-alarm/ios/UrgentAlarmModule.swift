import ActivityKit
import AlarmKit
import ExpoModulesCore
import SwiftUI

struct AlarmInput: Record {
  @Field var title: String = ""
  @Field var at: Double = 0 // mili giây
}

@available(iOS 26.0, *)
private struct TaskAlarm: AlarmMetadata {}

public class UrgentAlarmModule: Module {
  public func definition() -> ModuleDefinition {
    Name("UrgentAlarm")

    Constant("supported") { () -> Bool in
      if #available(iOS 26.0, *) { return true }
      return false
    }

    // Hỏi quyền đặt báo thức; đã trả lời rồi thì iPhone không hỏi lại.
    AsyncFunction("authorize") { () async throws -> Bool in
      guard #available(iOS 26.0, *) else { return false }
      return try await AlarmManager.shared.requestAuthorization() == .authorized
    }

    // Thay toàn bộ báo thức của app bằng danh sách mới. Cái đang reo thì để yên, người dùng tự tắt.
    AsyncFunction("replace") { (alarms: [AlarmInput]) async throws in
      guard #available(iOS 26.0, *) else { return }
      let manager = AlarmManager.shared
      for old in try manager.alarms where old.state != .alerting {
        try manager.cancel(id: old.id)
      }
      for alarm in alarms {
        let alert = AlarmPresentation.Alert(
          title: LocalizedStringResource(stringLiteral: alarm.title),
          stopButton: AlarmButton(text: "Tắt", textColor: .white, systemImageName: "stop.fill")
        )
        let attributes = AlarmAttributes<TaskAlarm>(presentation: AlarmPresentation(alert: alert), metadata: TaskAlarm(), tintColor: .blue)
        let configuration = AlarmManager.AlarmConfiguration<TaskAlarm>.alarm(
          schedule: .fixed(Date(timeIntervalSince1970: alarm.at / 1000)), attributes: attributes, stopIntent: nil, secondaryIntent: nil, sound: .default)
        _ = try await manager.schedule(id: UUID(), configuration: configuration)
      }
    }
  }
}
