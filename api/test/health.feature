Feature: Api skeleton
  The skeleton shows that the api starts, that its health check is open to everyone,
  and that any route not marked public is refused. It holds no product feature.

  Scenario: The health check answers without sign-in
    Given the api is started
    When a client asks for the health status
    Then the answer has status code 200
    And the answer says the api is "ok"

  Scenario: A route that is not marked public is refused
    Given the api is started with a route that is not marked public
    When a client calls that route
    Then the answer has status code 401
