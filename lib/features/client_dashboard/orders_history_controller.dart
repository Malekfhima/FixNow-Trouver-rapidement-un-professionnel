import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:fixnow/features/booking/booking_controller.dart';
import 'package:fixnow/models/service_request_model.dart';

final activeOrdersProvider = Provider<List<ServiceRequest>>((ref) {
  final requests =
      ref.watch(clientRequestsProvider).value ?? const <ServiceRequest>[];
  return requests
      .where((request) =>
          request.status == ServiceRequestStatus.pending ||
          request.status == ServiceRequestStatus.quoted ||
          request.status == ServiceRequestStatus.accepted ||
          request.status == ServiceRequestStatus.inProgress)
      .toList();
});

final pastOrdersProvider = Provider<List<ServiceRequest>>((ref) {
  final requests =
      ref.watch(clientRequestsProvider).value ?? const <ServiceRequest>[];
  return requests
      .where((request) =>
          request.status == ServiceRequestStatus.completed ||
          request.status == ServiceRequestStatus.declined ||
          request.status == ServiceRequestStatus.cancelled)
      .toList();
});

final disputedOrdersProvider = Provider<List<ServiceRequest>>((ref) {
  // No dispute status or dispute collection is currently part of the model.
  return const <ServiceRequest>[];
});
