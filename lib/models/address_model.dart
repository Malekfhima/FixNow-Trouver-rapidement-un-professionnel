/// A saved address of a client (used for service bookings).
///
/// Stored in `users/{uid}.addresses` (a list of maps) — only the owner
/// can write their user document (enforced by firestore.rules), so no
/// dedicated collection or rules change is needed.
class Address {
  /// Human-readable label, e.g. "Maison", "Bureau".
  final String label;

  /// Full street address (required).
  final String fullAddress;

  /// Optional city / notes / district.
  final String? notes;
  final String type;
  final String? building;
  final String? floor;
  final String? streetCode;
  final String? entryCode;
  final String? intercom;
  final String? caretaker;
  final String? keyBoxCode;
  final String? waterCutoff;
  final String? electricalPanel;
  final bool hasElevator;
  final bool hasCaretaker;
  final bool hasKeyBox;
  final bool isDefault;

  const Address({
    required this.label,
    required this.fullAddress,
    this.notes,
    this.type = 'home',
    this.building,
    this.floor,
    this.streetCode,
    this.entryCode,
    this.intercom,
    this.caretaker,
    this.keyBoxCode,
    this.waterCutoff,
    this.electricalPanel,
    this.hasElevator = false,
    this.hasCaretaker = false,
    this.hasKeyBox = false,
    this.isDefault = false,
  });

  factory Address.fromMap(Map<String, dynamic> map) {
    return Address(
      label: (map['label'] as String?) ?? '',
      fullAddress: (map['address'] as String?) ?? '',
      notes: map['notes'] as String?,
      type: (map['type'] as String?) ?? 'home',
      building: map['building'] as String?,
      floor: map['floor'] as String?,
      streetCode: map['streetCode'] as String?,
      entryCode: map['entryCode'] as String?,
      intercom: map['intercom'] as String?,
      caretaker: map['caretaker'] as String?,
      keyBoxCode: map['keyBoxCode'] as String?,
      waterCutoff: map['waterCutoff'] as String?,
      electricalPanel: map['electricalPanel'] as String?,
      hasElevator: map['hasElevator'] == true,
      hasCaretaker: map['hasCaretaker'] == true,
      hasKeyBox: map['hasKeyBox'] == true,
      isDefault: map['isDefault'] == true,
    );
  }

  Map<String, dynamic> toMap() => {
        'label': label,
        'address': fullAddress,
        if (notes != null && notes!.trim().isNotEmpty) 'notes': notes,
        'type': type,
        if (building?.trim().isNotEmpty == true) 'building': building,
        if (floor?.trim().isNotEmpty == true) 'floor': floor,
        if (streetCode?.trim().isNotEmpty == true) 'streetCode': streetCode,
        if (entryCode?.trim().isNotEmpty == true) 'entryCode': entryCode,
        if (intercom?.trim().isNotEmpty == true) 'intercom': intercom,
        if (caretaker?.trim().isNotEmpty == true) 'caretaker': caretaker,
        if (keyBoxCode?.trim().isNotEmpty == true) 'keyBoxCode': keyBoxCode,
        if (waterCutoff?.trim().isNotEmpty == true) 'waterCutoff': waterCutoff,
        if (electricalPanel?.trim().isNotEmpty == true)
          'electricalPanel': electricalPanel,
        'hasElevator': hasElevator,
        'hasCaretaker': hasCaretaker,
        'hasKeyBox': hasKeyBox,
        'isDefault': isDefault,
      };

  Address copyWith({
    String? label,
    String? fullAddress,
    String? notes,
    String? type,
    String? building,
    String? floor,
    String? streetCode,
    String? entryCode,
    String? intercom,
    String? caretaker,
    String? keyBoxCode,
    String? waterCutoff,
    String? electricalPanel,
    bool? hasElevator,
    bool? hasCaretaker,
    bool? hasKeyBox,
    bool? isDefault,
  }) {
    return Address(
      label: label ?? this.label,
      fullAddress: fullAddress ?? this.fullAddress,
      notes: notes ?? this.notes,
      type: type ?? this.type,
      building: building ?? this.building,
      floor: floor ?? this.floor,
      streetCode: streetCode ?? this.streetCode,
      entryCode: entryCode ?? this.entryCode,
      intercom: intercom ?? this.intercom,
      caretaker: caretaker ?? this.caretaker,
      keyBoxCode: keyBoxCode ?? this.keyBoxCode,
      waterCutoff: waterCutoff ?? this.waterCutoff,
      electricalPanel: electricalPanel ?? this.electricalPanel,
      hasElevator: hasElevator ?? this.hasElevator,
      hasCaretaker: hasCaretaker ?? this.hasCaretaker,
      hasKeyBox: hasKeyBox ?? this.hasKeyBox,
      isDefault: isDefault ?? this.isDefault,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Address &&
          other.label == label &&
          other.fullAddress == fullAddress &&
          other.notes == notes &&
          other.isDefault == isDefault;

  @override
  int get hashCode => Object.hash(label, fullAddress, notes, isDefault);

  @override
  String toString() => 'Address($label, $fullAddress)';
}
