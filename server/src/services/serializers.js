/** Fonctions de sérialisation : sortie API stable, jamais le hash de mot de passe. */

export function categoryJSON(category) {
  if (!category) return null;
  return {
    id: category._id?.toString?.() ?? category.id,
    name: category.name,
    slug: category.slug,
    icon: category.icon,
    color: category.color,
    bgColor: category.bgColor,
  };
}

export function userSummary(user) {
  if (!user) return null;
  return {
    id: (user._id ?? user.id).toString(),
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
    city: user.city ?? null,
  };
}

export function professionalJSON(pro) {
  const user = pro.user ?? {};
  const coords = pro.location?.coordinates;
  return {
    id: pro._id.toString(),
    userId: (user._id ?? pro.user)?.toString?.() ?? null,
    name: user.name ?? '',
    avatarUrl: user.avatarUrl ?? null,
    email: user.email ?? null,
    phone: user.phone ?? null,
    city: pro.city,
    address: pro.address,
    bio: pro.bio,
    hourlyRate: pro.hourlyRate,
    categories: (pro.categories ?? []).map(categoryJSON).filter(Boolean),
    gallery: pro.gallery ?? [],
    availability: pro.availability ?? [],
    experienceYears: pro.experienceYears,
    status: pro.status,
    ratingAvg: Math.round((pro.ratingAvg ?? 0) * 10) / 10,
    ratingCount: pro.ratingCount ?? 0,
    reviewCount: pro.reviewCount ?? 0,
    location:
      Array.isArray(coords) && coords.length === 2
        ? { lat: coords[1], lng: coords[0] }
        : null,
    distanceKm:
      typeof pro.distance === 'number' ? Math.round(pro.distance / 100) / 10 : null,
    createdAt: pro.createdAt,
  };
}

export function requestJSON(request) {
  return {
    id: request._id.toString(),
    client: userSummary(request.client),
    professional: userSummary(request.professional),
    category: categoryJSON(request.category),
    description: request.description,
    photos: request.photos ?? [],
    address: request.address,
    scheduledDate: request.scheduledDate ?? null,
    budget: request.budget ?? null,
    quotePrice: request.quotePrice ?? null,
    quoteNote: request.quoteNote ?? null,
    status: request.status,
    statusHistory: (request.statusHistory ?? []).map((entry) => ({
      status: entry.status,
      at: entry.at,
      by: entry.by?.toString?.() ?? null,
    })),
    reviewed: request.reviewed ?? false,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}

export function chatJSON(chat) {
  return {
    id: chat._id.toString(),
    client: userSummary(chat.client),
    professional: userSummary(chat.professional),
    lastMessage: chat.lastMessage ?? '',
    lastMessageAt: chat.lastMessageAt ?? null,
    unread:
      chat.unread instanceof Map
        ? Object.fromEntries(chat.unread)
        : { ...(chat.unread ?? {}) },
    createdAt: chat.createdAt,
  };
}

export function messageJSON(message) {
  return {
    id: message._id.toString(),
    chatId: message.chat?.toString?.() ?? message.chat,
    senderId: message.sender?._id?.toString?.() ?? message.sender?.toString?.(),
    sender: userSummary(message.sender),
    text: message.text ?? '',
    imageUrl: message.imageUrl ?? null,
    createdAt: message.createdAt,
  };
}

export function reviewJSON(review) {
  return {
    id: review._id.toString(),
    requestId: review.request?.toString?.() ?? review.request,
    client: userSummary(review.client),
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
  };
}

export function notificationJSON(notification) {
  return {
    id: notification._id.toString(),
    type: notification.type,
    title: notification.title,
    body: notification.body,
    relatedId: notification.relatedId ?? null,
    read: notification.read,
    createdAt: notification.createdAt,
  };
}
