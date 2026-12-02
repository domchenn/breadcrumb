// Breadcrumb's local Expo module, on Apple MapKit:
// - searchPlaces: places matching typed text near Boston (MKLocalSearch), for Make a
//   trail's stop search. Only the typed text and the search area go to Apple.
// - suggestPlaces / resolveSuggestion: Apple Maps-style suggestions while you type
//   (MKLocalSearchCompleter, many results for half-typed words), then the place you tap
//   (MKLocalSearch for that suggestion). Only the typed text and the map area go to Apple.
// - nearbyPlaces: points of interest (cafés, parks, museums…) around a point on the map
//   (MKLocalPointsOfInterestRequest), for Make a trail's + pins. Only that point goes to Apple.
// - route: a walking, cycling or driving route between two points (MKDirections), as
//   its line, seconds and meters, or null when Apple has no route. Apple has no transit
//   route lines, so bus, T and ferry legs never ask. Used by src/lib/travelRoutes.ts.
// - snapshot: a small real map image (MKMapSnapshotter) of a trail's stops with a dot
//   on each (the first in the start colour) over any real route lines it's given, saved
//   once in the caches folder. Used by the trail thumbnails (src/components/TrailThumb.tsx).
// Only stop coordinates are sent to Apple, never the user's location.
import ExpoModulesCore
import MapKit
import UIKit

/// A route to ask Apple for. `mode` is "walk", "bike" or "drive".
struct RouteRequest: Record {
  @Field var fromLatitude: Double = 0
  @Field var fromLongitude: Double = 0
  @Field var toLatitude: Double = 0
  @Field var toLongitude: Double = 0
  @Field var mode: String = "walk"
}

/// What to draw: `key` names the cached file (the caller makes it unique per trail and
/// stops); colours are hex strings from the app's design tokens.
struct SnapshotRequest: Record {
  @Field var key: String = ""
  @Field var latitudes: [Double] = []
  @Field var longitudes: [Double] = []
  @Field var width: Double = 0
  @Field var height: Double = 0
  @Field var dotHex: String = ""
  @Field var startHex: String = ""
  /// Real routes to draw under the dots, one array of points per line.
  @Field var lineLatitudes: [[Double]] = []
  @Field var lineLongitudes: [[Double]] = []
  @Field var lineHex: String = ""
  /// Only return the cached image; don't make one.
  @Field var cachedOnly: Bool = false
}

/// Keeps one MKLocalSearchCompleter and answers each query with its latest results.
/// A newer query answers the older one with no results. Used on the main thread only.
final class PlaceSuggester: NSObject, MKLocalSearchCompleterDelegate {
  private let completer = MKLocalSearchCompleter()
  private var pending: Promise?
  /// The last results, so a tapped suggestion can be looked up.
  private(set) var latest: [MKLocalSearchCompletion] = []

  override init() {
    super.init()
    completer.delegate = self
    completer.resultTypes = [.pointOfInterest, .address]
  }

  func suggest(_ query: String, region: MKCoordinateRegion, promise: Promise) {
    pending?.resolve([])
    pending = promise
    completer.region = region
    completer.queryFragment = query
  }

  func completerDidUpdateResults(_ completer: MKLocalSearchCompleter) {
    latest = Array(completer.results.prefix(15))
    pending?.resolve(latest.map { ["title": $0.title, "subtitle": $0.subtitle] })
    pending = nil
  }

  func completer(_ completer: MKLocalSearchCompleter, didFailWithError error: Error) {
    pending?.resolve([])
    pending = nil
  }
}

public class AppleDirectionsModule: Module {
  private lazy var suggester = PlaceSuggester()

  public func definition() -> ModuleDefinition {
    Name("AppleDirections")

    // Suggestions for what you've typed so far, near a point: up to 15 of {title, subtitle}.
    AsyncFunction("suggestPlaces") { (query: String, nearLatitude: Double, nearLongitude: Double, promise: Promise) in
      let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
      guard !trimmed.isEmpty else {
        promise.resolve([])
        return
      }
      let region = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: nearLatitude, longitude: nearLongitude),
        latitudinalMeters: 30000,
        longitudinalMeters: 30000
      )
      self.suggester.suggest(trimmed, region: region, promise: promise)
    }.runOnQueue(.main)

    // The place behind one of the last suggestions (matched by title and subtitle), as a
    // FoundPlace, or null if it's no longer there or Apple can't find it.
    AsyncFunction("resolveSuggestion") { (title: String, subtitle: String, promise: Promise) in
      guard let completion = self.suggester.latest.first(where: { $0.title == title && $0.subtitle == subtitle }) else {
        promise.resolve(nil)
        return
      }
      MKLocalSearch(request: MKLocalSearch.Request(completion: completion)).start { response, _ in
        promise.resolve(Self.encode(response?.mapItems ?? [], limit: 1).first)
      }
    }.runOnQueue(.main)

    // Places matching what you typed, near a point (Boston), for Make a trail: name,
    // address, coordinates, neighborhood and kind. Empty when nothing matches or Apple fails.
    AsyncFunction("searchPlaces") { (query: String, nearLatitude: Double, nearLongitude: Double, promise: Promise) in
      let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
      guard !trimmed.isEmpty else {
        promise.resolve([])
        return
      }
      let request = MKLocalSearch.Request()
      request.naturalLanguageQuery = trimmed
      request.region = MKCoordinateRegion(
        center: CLLocationCoordinate2D(latitude: nearLatitude, longitude: nearLongitude),
        latitudinalMeters: 30000,
        longitudinalMeters: 30000
      )
      request.resultTypes = [.pointOfInterest, .address]
      MKLocalSearch(request: request).start { response, _ in
        promise.resolve(Self.encode(response?.mapItems ?? [], limit: 15))
      }
    }

    // Points of interest within `radius` meters of a point (capped at Apple's maximum),
    // the kinds a trail stops at. Empty when Apple fails.
    AsyncFunction("nearbyPlaces") { (latitude: Double, longitude: Double, radius: Double, promise: Promise) in
      let center = CLLocationCoordinate2D(latitude: latitude, longitude: longitude)
      let request = MKLocalPointsOfInterestRequest(center: center, radius: min(max(radius, 100), MKLocalPointsOfInterestRequest.maxRadius))
      request.pointOfInterestFilter = MKPointOfInterestFilter(including: Self.stopKinds)
      MKLocalSearch(request: request).start { response, _ in
        promise.resolve(Self.encode(response?.mapItems ?? [], limit: 25))
      }
    }

    AsyncFunction("route") { (leg: RouteRequest, promise: Promise) in
      let transport: MKDirectionsTransportType
      switch leg.mode {
      case "bike": transport = .cycling
      case "drive": transport = .automobile
      case "walk": transport = .walking
      default:
        promise.resolve(nil)
        return
      }
      let request = MKDirections.Request()
      request.source = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: leg.fromLatitude, longitude: leg.fromLongitude)))
      request.destination = MKMapItem(placemark: MKPlacemark(coordinate: CLLocationCoordinate2D(latitude: leg.toLatitude, longitude: leg.toLongitude)))
      request.transportType = transport
      request.requestsAlternateRoutes = false

      MKDirections(request: request).calculate { response, _ in
        guard let route = response?.routes.first else {
          promise.resolve(nil)
          return
        }
        let count = route.polyline.pointCount
        var points = [CLLocationCoordinate2D](repeating: kCLLocationCoordinate2DInvalid, count: count)
        route.polyline.getCoordinates(&points, range: NSRange(location: 0, length: count))
        promise.resolve([
          "seconds": route.expectedTravelTime,
          "meters": route.distance,
          "coordinates": points.map { ["latitude": $0.latitude, "longitude": $0.longitude] },
        ])
      }
    }

    AsyncFunction("snapshot") { (request: SnapshotRequest, promise: Promise) in
      let key = request.key
      let width = request.width
      let height = request.height
      let dotHex = request.dotHex
      let startHex = request.startHex
      let coordinates = zip(request.latitudes, request.longitudes).map { CLLocationCoordinate2D(latitude: $0, longitude: $1) }
      guard !coordinates.isEmpty, width > 0, height > 0 else {
        promise.resolve(nil)
        return
      }

      let folder = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("trail-thumbs", isDirectory: true)
      let safeKey = key.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? key
      let file = folder.appendingPathComponent("\(safeKey).png")
      if FileManager.default.fileExists(atPath: file.path) {
        promise.resolve(file.absoluteString)
        return
      }
      if request.cachedOnly {
        promise.resolve(nil)
        return
      }
      let lines: [[CLLocationCoordinate2D]] = zip(request.lineLatitudes, request.lineLongitudes).map { lats, lngs in
        zip(lats, lngs).map { CLLocationCoordinate2D(latitude: $0, longitude: $1) }
      }

      // The stops' bounding box, at least ~600 m across, with room around the dots.
      var rect = MKMapRect.null
      for coordinate in coordinates + lines.flatMap({ $0 }) {
        let point = MKMapPoint(coordinate)
        rect = rect.union(MKMapRect(x: point.x, y: point.y, width: 0, height: 0))
      }
      let perMeter = MKMapPointsPerMeterAtLatitude(coordinates[0].latitude)
      let minSide = 600 * perMeter
      let side = max(rect.size.width, rect.size.height, minSide) * 1.45
      let center = MKMapPoint(x: rect.midX, y: rect.midY)
      let aspect = width / height
      let mapRect = MKMapRect(
        x: center.x - side * max(aspect, 1) / 2,
        y: center.y - side / max(aspect, 1) / 2,
        width: side * max(aspect, 1),
        height: side / max(aspect, 1)
      )

      let options = MKMapSnapshotter.Options()
      options.mapRect = mapRect
      options.size = CGSize(width: width, height: height)
      options.pointOfInterestFilter = .excludingAll
      options.showsBuildings = false
      options.traitCollection = UITraitCollection(userInterfaceStyle: .light)

      MKMapSnapshotter(options: options).start { snapshot, _ in
        guard let snapshot else {
          promise.resolve(nil)
          return
        }
        let format = UIGraphicsImageRendererFormat()
        format.scale = snapshot.image.scale
        let image = UIGraphicsImageRenderer(size: options.size, format: format).image { _ in
          snapshot.image.draw(at: .zero)
          let lineColor = Self.color(hex: request.lineHex)
          for line in lines where line.count > 1 {
            let path = UIBezierPath()
            path.move(to: snapshot.point(for: line[0]))
            for coordinate in line.dropFirst() {
              path.addLine(to: snapshot.point(for: coordinate))
            }
            path.lineWidth = 3
            path.lineCapStyle = .round
            path.lineJoinStyle = .round
            lineColor.setStroke()
            path.stroke()
          }
          let dot = Self.color(hex: dotHex)
          let start = Self.color(hex: startHex)
          // Later stops first, so the start dot sits on top.
          for (index, coordinate) in coordinates.enumerated().reversed() {
            let point = snapshot.point(for: coordinate)
            let radius: CGFloat = index == 0 ? 5.5 : 4.5
            let circle = UIBezierPath(ovalIn: CGRect(x: point.x - radius, y: point.y - radius, width: radius * 2, height: radius * 2))
            UIColor.white.setStroke()
            circle.lineWidth = 2
            (index == 0 ? start : dot).setFill()
            circle.fill()
            circle.stroke()
          }
        }
        do {
          try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
          guard let data = image.pngData() else {
            promise.resolve(nil)
            return
          }
          try data.write(to: file, options: .atomic)
          promise.resolve(file.absoluteString)
        } catch {
          promise.resolve(nil)
        }
      }
    }
  }

  /// Places worth stopping at on a trail.
  static let stopKinds: [MKPointOfInterestCategory] = [
    .bakery, .brewery, .cafe, .foodMarket, .nightlife, .restaurant, .winery,
    .beach, .marina, .nationalPark, .park,
    .library, .movieTheater, .museum, .theater,
    .store,
    .amusementPark, .aquarium, .stadium, .zoo,
  ]

  /// Map items as the JS FoundPlace: name, address, coordinates, the area Apple puts it
  /// in, and its kind ("Cafe", "Park"…: the category name without Apple's prefix) or null.
  static func encode(_ items: [MKMapItem], limit: Int) -> [[String: Any]] {
    return items.prefix(limit).compactMap { item in
      let placemark = item.placemark
      let coordinate = placemark.coordinate
      guard CLLocationCoordinate2DIsValid(coordinate) else { return nil }
      let street = [placemark.subThoroughfare, placemark.thoroughfare].compactMap { $0 }.joined(separator: " ")
      let address = [street.isEmpty ? nil : street, placemark.locality].compactMap { $0 }.joined(separator: ", ")
      let areaName: String? = placemark.subLocality ?? placemark.locality
      let area: Any = areaName ?? NSNull()
      let kindName: String? = item.pointOfInterestCategory?.rawValue.replacingOccurrences(of: "MKPOICategory", with: "")
      let kind: Any = kindName ?? NSNull()
      return [
        "name": item.name ?? street,
        "address": address,
        "latitude": coordinate.latitude,
        "longitude": coordinate.longitude,
        "neighborhood": area,
        "kind": kind,
      ]
    }
  }

  /// "#RRGGBB" → UIColor; black if the string isn't a 6-digit hex colour.
  static func color(hex: String) -> UIColor {
    let digits = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    guard digits.count == 6, let value = UInt32(digits, radix: 16) else { return .black }
    return UIColor(
      red: CGFloat((value >> 16) & 0xFF) / 255,
      green: CGFloat((value >> 8) & 0xFF) / 255,
      blue: CGFloat(value & 0xFF) / 255,
      alpha: 1
    )
  }
}
