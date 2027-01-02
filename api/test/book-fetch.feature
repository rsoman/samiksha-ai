@spec-002
Feature: Fetch a Gutenberg book's text and details safely
  The book fetch takes a book id and answers with the book or a failure. The tests run it for book
  1342 against a stand-in mirror that serves saved Gutenberg files. The network, the name lookup and
  the clock are controlled by the test.

  @AC1
  Scenario: A public-domain book is answered with its details and its whole text
    When the book fetch is run for book 1342
    Then the book has id 1342, title "Pride and Prejudice" and author "Austen, Jane"
    And the book page address is "https://www.gutenberg.org/ebooks/1342"
    And the book's text is the saved text file character for character

  @AC1
  Scenario: A byte order mark at the start of the text is kept
    Given the text file is the bytes EF BB BF followed by "Title"
    When the book fetch is run for book 1342
    Then the book's text is the mark U+FEFF followed by "Title"

  @AC2
  Scenario: With no mirror setting the two files are asked from gutenberg.pglaf.org
    When the book fetch is run for book 1342
    Then the requests are, in order:
      | https://gutenberg.pglaf.org/cache/epub/1342/pg1342.rdf |
      | https://gutenberg.pglaf.org/cache/epub/1342/pg1342.txt |

  @AC2
  Scenario Outline: The two files are asked from the mirror that is set
    Given the mirror setting is "<mirror>"
    When the book fetch is run for book 1342
    Then the requests are, in order:
      | https://mirror.example.org/pg/cache/epub/1342/pg1342.rdf |
      | https://mirror.example.org/pg/cache/epub/1342/pg1342.txt |

    Examples:
      | mirror                         |
      | https://mirror.example.org/pg  |
      | https://mirror.example.org/pg/ |

  @AC2
  Scenario: A failed request is not sent a second time
    Given the text request answers HTTP 500
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And one details request and one text request were made

  @AC2
  Scenario: A failed details request is not sent a second time
    Given the details request answers HTTP 500
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And only one details request was made

  @AC3
  Scenario: Every request, redirects included, gives the program's name
    Given the details request is redirected once
    When the book fetch is run for book 1342
    Then the mirror saw 3 requests, each with the program name "Samiksha-AI/0.1 (+https://github.com/rsoman/samiksha-ai)"

  @AC4
  Scenario: One author is answered as written
    Given the details file names the author "Austen, Jane"
    When the book fetch is run for book 1342
    Then the author is "Austen, Jane"

  @AC4
  Scenario: Several authors are joined in file order and a translator is left out
    Given the details file names the authors "Marx, Karl" and "Engels, Friedrich" and a translator
    When the book fetch is run for book 1342
    Then the author is "Marx, Karl; Engels, Friedrich"

  @AC4
  Scenario: A details file with no author gives an empty author
    Given the details file names no author
    When the book fetch is run for book 1342
    Then the author is ""

  @AC5
  Scenario: A public-domain book with no title is answered with an empty title
    Given the details file has no title
    When the book fetch is run for book 1342
    Then the book has id 1342, title "" and author "Austen, Jane"
    And the book's text is the saved text file character for character

  @AC6
  Scenario Outline: A book not stated to be public domain is not found
    Given the details file <rights>
    When the book fetch is run for book 1342
    Then the fetch fails with "book-not-found"
    And the text file is never asked for

    Examples:
      | rights                  |
      | says it is copyrighted  |
      | has no rights statement |

  @AC7
  Scenario Outline: A details file the mirror says does not exist means the book is not found
    Given the details request answers HTTP <status>
    When the book fetch is run for book 1342
    Then the fetch fails with "book-not-found"
    And the text file is never asked for

    Examples:
      | status |
      | 404    |
      | 410    |

  @AC7
  Scenario: A text file the mirror says does not exist means the book is not found
    Given the text request answers HTTP 404
    When the book fetch is run for book 1342
    Then the fetch fails with "book-not-found"
    And one details request and one text request were made

  @AC8
  Scenario Outline: A details file that cannot be used stops the fetch
    Given the details file is <content>
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And the text file is never asked for

    Examples:
      | content                                                |
      | an HTML error page                                     |
      | that of book 84                                        |
      | padded to 1048577 bytes                                |
      | one with an author of 10001 characters                 |
      | one that points 14000 times to a 500000-character name |

  @AC8
  Scenario: A details file that never ends is read just past 1 MB
    Given the details file never ends
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And the text file is never asked for
    And reading stopped soon after the limit

  @AC8
  Scenario Outline: A details file at a limit is still used
    Given the details file is <content>
    When the book fetch is run for book 1342
    Then the book's text is the saved text file character for character

    Examples:
      | content                                |
      | padded to 1048576 bytes                |
      | one with an author of 10000 characters |

  @AC9
  Scenario Outline: A text of exactly the limit is accepted
    Given the size limit setting is <setting>
    And the text file is <bytes> bytes long
    When the book fetch is run for book 1342
    Then the book's text is <bytes> characters long

    Examples:
      | setting | bytes   |
      | 102400  | 102400  |
      | not set | 4194304 |

  @AC9
  Scenario Outline: A text over the limit is too large
    Given the size limit setting is <setting>
    And the text file is <bytes> bytes long
    When the book fetch is run for book 1342
    Then the fetch fails with "book-too-large"

    Examples:
      | setting | bytes   |
      | 102400  | 102401  |
      | not set | 4194305 |

  @AC9
  Scenario: A text that never ends is read just past the limit
    Given the size limit setting is 102400
    And the text file never ends
    When the book fetch is run for book 1342
    Then the fetch fails with "book-too-large"
    And reading stopped soon after the limit

  @AC10
  Scenario Outline: A file that cannot be fetched is unavailable
    Given <trouble>
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And the fetch tried to reach the mirror

    Examples:
      | trouble                                           |
      | the mirror refuses the connection                 |
      | the mirror's certificate is not valid             |
      | the mirror's certificate is for another host name |
      | the connection drops halfway through the text     |
      | the text request answers HTTP 500                 |
      | the text request answers HTTP 403                 |
      | the text request answers HTTP 429                 |
      | the text request answers HTTP 204                 |

  @AC11
  Scenario: A mirror that never answers is given up on at the time limit
    Given the time limit setting is 5 seconds and the test controls the clock
    And the details request is never answered
    When the clock runs until 5 seconds have passed
    Then the fetch was still running just before 5 seconds
    And the fetch fails with "content-unavailable"

  @AC11
  Scenario: A text that arrives too slowly is given up on at the time limit
    Given the time limit setting is 5 seconds and the test controls the clock
    And the text arrives a few bytes each second for 10 seconds
    When the clock runs until 5 seconds have passed
    Then the fetch was still running just before 5 seconds
    And the fetch fails with "content-unavailable"

  @AC12
  Scenario: Five redirects within the mirror are followed
    Given the text request is redirected 5 times within the mirror
    When the book fetch is run for book 1342
    Then the book's text is the saved text file character for character

  @AC12
  Scenario: A sixth redirect stops the fetch
    Given the text request is redirected 6 times within the mirror
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And the text file was asked for 6 times

  @AC13
  Scenario Outline: A redirect away from the mirror is not followed
    Given the text request is redirected to "<target>"
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And no request reaches "<target>"

    Examples:
      | target                             |
      | https://example.com/x              |
      | https://www.gutenberg.org/x        |
      | http://gutenberg.pglaf.org/x       |
      | https://gutenberg.pglaf.org:8443/x |

  @AC14
  Scenario Outline: A mirror name that stands for a private address is not connected to
    Given the mirror's host name stands for "<addresses>"
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And no connection is made

    Examples:
      | addresses              |
      | 127.0.0.1              |
      | 10.0.0.1               |
      | 169.254.169.254        |
      | ::1                    |
      | fd00::1                |
      | ::ffff:127.0.0.1       |
      | 93.184.216.34 10.0.0.1 |

  @AC14
  Scenario: An address that turns private after the check is never connected to
    Given the mirror's host name stands for a public address at first and a private one afterwards
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And only the public address was ever allowed for a connection

  @AC14
  Scenario: A redirect is checked for a private address too
    Given the text request is redirected once and the name then stands for "127.0.0.1"
    When the book fetch is run for book 1342
    Then the fetch fails with "content-unavailable"
    And the text file was asked for 1 times

  @AC15
  Scenario Outline: Each failure carries its code and retry mark and nothing else
    Given <cause>
    When the book fetch is run for book 1342
    Then the fetch fails with "<code>"
    And the failure holds no address, network detail or book text

    Examples:
      | cause                                         | code                |
      | the details request answers HTTP 404          | book-not-found      |
      | the mirror's host name stands for "10.0.0.1"  | content-unavailable |
      | the text is over a size limit of 102400 bytes | book-too-large      |

  @AC16
  Scenario: Wrong settings are all reported together and the api does not start
    When the api is started with these fetch settings:
      | GUTENBERG_MAX_BOOK_BYTES          | 102399                     |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | 121                        |
      | GUTENBERG_MIRROR_URL              | http://gutenberg.pglaf.org |
    Then the api does not start and the message has the lines for:
      | GUTENBERG_MAX_BOOK_BYTES          |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS |
      | GUTENBERG_MIRROR_URL              |

  @AC16
  Scenario Outline: One wrong setting stops the start
    When the api is started with <name> set to "<value>"
    Then the api does not start and the message has the lines for:
      | <name> |

    Examples:
      | name                              | value                                   |
      | GUTENBERG_MAX_BOOK_BYTES          | 20971521                                |
      | GUTENBERG_MAX_BOOK_BYTES          | 102400.5                                |
      | GUTENBERG_MAX_BOOK_BYTES          | abc                                     |
      | GUTENBERG_MAX_BOOK_BYTES          |                                         |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | 4                                       |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | 5.5                                     |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | abc                                     |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS |                                         |
      | GUTENBERG_MIRROR_URL              | https://user@gutenberg.pglaf.org        |
      | GUTENBERG_MIRROR_URL              | https://user:secret@gutenberg.pglaf.org |
      | GUTENBERG_MIRROR_URL              | https://gutenberg.pglaf.org/?a=1        |
      | GUTENBERG_MIRROR_URL              | https://gutenberg.pglaf.org/#a          |
      | GUTENBERG_MIRROR_URL              | https://                                |
      | GUTENBERG_MIRROR_URL              | abc                                     |
      | GUTENBERG_MIRROR_URL              |                                         |

  @AC16
  Scenario Outline: The ends of each range are accepted
    When the api is started with <name> set to "<value>"
    Then the api starts and reads <name> as the number <value>

    Examples:
      | name                              | value    |
      | GUTENBERG_MAX_BOOK_BYTES          | 102400   |
      | GUTENBERG_MAX_BOOK_BYTES          | 20971520 |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | 5        |
      | GUTENBERG_REQUEST_TIMEOUT_SECONDS | 120      |
